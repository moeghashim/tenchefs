import { Array as Arr, Deferred, Effect, Fiber, FiberSet, Function, Option, Queue, Ref } from "effect";
import type { CallFailure, ClientWithAgentSessionState } from "./adapters/sdk.ts";
import type { During, Heard, Spawner, Waiting } from "./wake-waiting.ts";
import type { InboxItem, MessageId } from "../../../sdk/index.ts";
import {
  batchOf,
  doneRunning,
  idsOf,
  isMention,
  nothingWaiting,
  takeQueued,
  undeliveredAmong,
  unreadAmong,
  withHeard,
  withHeld,
  withInRun,
  withLeft,
  withRedelivered,
  withReleased,
  withRetried,
  withRun,
  withSpent,
} from "./wake-waiting.ts";
import { intoRunning, liveFirst, refusedAsBusy } from "./live-delivery.ts";
import { printLine, stillJson } from "./output.ts";
import type { Registration } from "./registrations.ts";
import type { RunFailure } from "./wake-run-failure.ts";
import type { RunPlace } from "./run-place.ts";
import type { Scope } from "effect";
import { callClient } from "./adapters/sdk.ts";
import { wakeRun } from "./wake-run.ts";

const NONE_REDELIVERED = 0;

interface Waking {
  readonly asAgent: ClientWithAgentSessionState;
  readonly during: During;
  readonly latest: Effect.Effect<Registration>;
  readonly place: RunPlace;
  readonly registration: Registration;
}

interface WakeQueue {
  readonly catchUp: Effect.Effect<void, CallFailure>;
  readonly hear: (item: InboxItem) => Effect.Effect<void>;
  readonly inRun: Effect.Effect<readonly MessageId[]>;
  readonly redeliver: Effect.Effect<number>;
  readonly standDown: Effect.Effect<void>;
  readonly stop: Effect.Effect<void>;
}

function inboxOf(asAgent: ClientWithAgentSessionState): Effect.Effect<readonly InboxItem[], CallFailure> {
  return Effect.map(callClient((client) => client.inbox())(asAgent), ({ items }) => items);
}

function stillUnread(
  asAgent: ClientWithAgentSessionState,
  items: readonly InboxItem[],
): Effect.Effect<readonly InboxItem[]> {
  return inboxOf(asAgent).pipe(
    Effect.map(unreadAmong(items)),
    Effect.orElseSucceed(() => items),
  );
}

function mentionsOf(asAgent: ClientWithAgentSessionState): Effect.Effect<readonly InboxItem[], CallFailure> {
  return Effect.map(inboxOf(asAgent), (items) => Arr.filter(items, isMention));
}

interface Queued extends Waking {
  readonly change: (next: (waiting: Waiting) => Waiting) => Effect.Effect<Waiting>;
  readonly claim: (
    next: (waiting: Waiting) => readonly [readonly InboxItem[], Waiting],
  ) => Effect.Effect<readonly InboxItem[]>;
  readonly take: Effect.Effect<readonly InboxItem[]>;
}

function runGiven(queued: Queued) {
  const { asAgent, change, during, latest, place } = queued;
  return (offered: readonly InboxItem[]): Effect.Effect<void, never, Spawner> =>
    Effect.gen(function* runAndRetry() {
      const registration = yield* latest;
      const given = yield* liveFirst({
        log: place.log,
        registration,
        unreadOf: (items) => stillUnread(asAgent, items),
      })(offered);
      if (!Arr.isReadonlyArrayNonEmpty(given)) {
        return;
      }
      function settle(failure: Option.Option<RunFailure>): Effect.Effect<void> {
        return Option.match(failure, {
          onNone: () => during.ended,
          onSome: (failed) => {
            const spent = Option.match(failed.memoryCap, {
              onNone: () => Function.identity<Waiting>,
              onSome: () => withSpent(given),
            });
            return Effect.flatMap(Effect.map(change(spent), undeliveredAmong(given)), (undelivered) =>
              during.failed(failed, given, undelivered),
            );
          },
        });
      }
      const run = Effect.ensuring(
        wakeRun({ items: given, place, refusedAsBusy: refusedAsBusy(registration), registration, settle }),
        change(doneRunning),
      );
      yield* Effect.andThen(change(withInRun(given)), during.started);
      yield* Effect.onInterrupt(run, () => during.ended);
      const unread = yield* stillUnread(asAgent, given);
      yield* change(withRetried(unread));
    });
}

function batched(queued: Queued, items: readonly InboxItem[]): Effect.Effect<readonly InboxItem[]> {
  return Effect.flatMap(Effect.option(inboxOf(queued.asAgent)), (inbox) =>
    queued.claim(
      Option.match(inbox, {
        onNone: () => (waiting: Waiting) => [items, withRun(items)(waiting)] as const,
        onSome: (current) => batchOf({ inbox: current, taken: items }),
      }),
    ),
  );
}

function runOrSkip(queued: Queued) {
  return (items: readonly InboxItem[]): Effect.Effect<void, never, Spawner> =>
    Effect.flatMap(batched(queued, items), (unread) => {
      if (Arr.isReadonlyArrayNonEmpty(unread)) {
        return runGiven(queued)(unread);
      }
      const { agent } = queued.registration;
      return Effect.andThen(
        queued.place.log.record(agent, { messages: idsOf(items), type: "skip" }),
        printLine({ line: { agent, messages: idsOf(items), type: "wake-skipped" }, text: stillJson }),
      );
    });
}

function nextRun(queued: Queued): Effect.Effect<boolean, never, Spawner> {
  return Effect.gen(function* runWhatIsQueued() {
    const items = yield* queued.take;
    yield* Effect.when(runOrSkip(queued)(items), Effect.succeed(Arr.isReadonlyArrayNonEmpty(items)));
    const { queued: left } = yield* queued.change(doneRunning);
    return Arr.isReadonlyArrayNonEmpty(left);
  });
}

function runUntilEmpty(queued: Queued): Effect.Effect<void, never, Spawner> {
  return Effect.flatMap(nextRun(queued), (more) => {
    if (more) {
      return runUntilEmpty(queued);
    }
    return Effect.void;
  });
}

interface Serving {
  readonly drain: Effect.Effect<void, never, Spawner>;
  readonly signalled: Effect.Effect<true>;
  readonly stopped: Effect.Effect<boolean>;
}

function isTrue(more: boolean): boolean {
  return more;
}

function serveUntilStopped({ drain, signalled, stopped }: Serving): Effect.Effect<void, never, Spawner> {
  const next = Effect.raceFirst(Effect.as(signalled, true), Effect.as(stopped, false));
  const once = Effect.tap(next, (go) => Effect.when(drain, Effect.succeed(go)));
  return Effect.asVoid(Effect.repeat(once, { while: isTrue }));
}

function unlessStopped(
  take: Effect.Effect<readonly InboxItem[]>,
  isStopped: Effect.Effect<boolean>,
): Effect.Effect<readonly InboxItem[]> {
  return Effect.zipWith(take, isStopped, (items, stopped) => Arr.filter(items, () => !stopped));
}

function sayWaiting(agent: string) {
  return (message: MessageId): Effect.Effect<void> =>
    printLine({ line: { agent, message, type: "mention-waiting" }, text: stillJson });
}

interface Hearing {
  readonly change: (next: (waiting: Waiting) => Waiting) => Effect.Effect<Waiting>;
  readonly fork: (effect: Effect.Effect<void>) => Effect.Effect<void>;
  readonly heard: (items: readonly InboxItem[]) => Effect.Effect<Heard>;
  readonly provided: <Value>(effect: Effect.Effect<Value, never, Spawner>) => Effect.Effect<Value>;
  readonly signal: Effect.Effect<void>;
  readonly waking: Waking;
}

function requeued({ change, signal, waking }: Hearing, fresh: readonly InboxItem[]) {
  return (left: readonly InboxItem[]): Effect.Effect<void> =>
    Effect.gen(function* queueWhatIsLeft() {
      yield* change(withLeft({ delivered: fresh, left }));
      yield* Effect.forEach(idsOf(left), sayWaiting(waking.registration.agent), { concurrency: 1, discard: true });
      yield* signal;
    });
}

function intoTheRun(hearing: Hearing) {
  const { fork, provided, waking } = hearing;
  function unreadOf(given: readonly InboxItem[]): Effect.Effect<readonly InboxItem[]> {
    return stillUnread(waking.asAgent, given);
  }
  return (fresh: readonly InboxItem[]): Effect.Effect<void> =>
    Effect.gen(function* deliverIntoTheRun() {
      const registration = yield* waking.latest;
      const left = yield* provided(intoRunning({ log: waking.place.log, registration, unreadOf })(fresh));
      yield* fork(Effect.flatMap(left, requeued(hearing, fresh)));
    });
}

function queuedOrDelivered(hearing: Hearing, { fresh, running }: Heard): Effect.Effect<void> {
  if (running && Arr.isReadonlyArrayNonEmpty(fresh)) {
    return intoTheRun(hearing)(fresh);
  }
  return hearing.signal;
}

function heardAll(hearing: Hearing) {
  const { heard, waking } = hearing;
  const { agent } = waking.registration;
  return (items: readonly InboxItem[]): Effect.Effect<void> =>
    Effect.gen(function* queueOrDeliver() {
      const now = yield* heard(items);
      yield* queuedOrDelivered(hearing, now);
      yield* Effect.forEach(
        idsOf(now.fresh),
        (message) => waking.place.log.record(agent, { message, type: "mention" }),
        {
          concurrency: 1,
          discard: true,
        },
      );
    });
}

function wakeQueue(waking: Waking): Effect.Effect<WakeQueue, never, Scope.Scope | Spawner> {
  return Effect.gen(function* serialWakeRuns() {
    const state = yield* Ref.make<Waiting>(nothingWaiting);
    const signal = yield* Queue.unbounded<true>();
    const stopping = yield* Deferred.make<boolean>();
    const fibers = yield* FiberSet.make();
    const services = yield* Effect.context<Spawner>();
    function change(next: (waiting: Waiting) => Waiting): Effect.Effect<Waiting> {
      return Ref.updateAndGet(state, next);
    }
    const hearAll = heardAll({
      change,
      fork: (effect) => Effect.asVoid(FiberSet.run(fibers, effect)),
      heard: (items) => Ref.modify(state, withHeard(items)),
      provided: (effect) => Effect.provide(effect, services),
      signal: Effect.asVoid(Queue.offer(signal, true)),
      waking,
    });
    const drain = runUntilEmpty({
      ...waking,
      change,
      claim: (next) => Ref.modify(state, next),
      take: unlessStopped(Ref.modify(state, takeQueued), Deferred.isDone(stopping)),
    });
    const running = yield* Effect.forkScoped(
      serveUntilStopped({ drain, signalled: Queue.take(signal), stopped: Deferred.await(stopping) }),
    );
    return {
      catchUp: Effect.andThen(change(withReleased), Effect.flatMap(mentionsOf(waking.asAgent), hearAll)),
      hear: (item: InboxItem) => hearAll([item]),
      inRun: Effect.map(Ref.get(state), ({ inRun }) => inRun),
      redeliver: Effect.gen(function* forgetRunCounts() {
        const mentions = yield* Effect.orElseSucceed(mentionsOf(waking.asAgent), Arr.empty);
        const count = yield* Ref.modify(state, withRedelivered(mentions));
        yield* Effect.when(Queue.offer(signal, true), Effect.succeed(count > NONE_REDELIVERED));
        return count;
      }),
      standDown: Effect.asVoid(change(withHeld)),
      stop: Effect.andThen(Deferred.succeed(stopping, true), Fiber.join(running)),
    };
  });
}

export type { During, Spawner } from "./wake-waiting.ts";
export { type WakeQueue, wakeQueue };
