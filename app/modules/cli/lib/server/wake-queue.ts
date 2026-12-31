import { Array as Arr, Deferred, Effect, Fiber, FiberSet, Option, Queue, Ref } from "effect";
import type { CallFailure, ClientWithAgentSessionState } from "./adapters/sdk.ts";
import type { Heard, Spawner, Waiting } from "./wake-waiting.ts";
import type { InboxItem, MessageId } from "../../../sdk/index.ts";
import type { Queued, Waking } from "./wake-given.ts";
import {
  batchOf,
  doneRunning,
  idsOf,
  isMention,
  nothingWaiting,
  takeQueued,
  withHeard,
  withHeld,
  withLeft,
  withRedelivered,
  withReleased,
  withRun,
} from "./wake-waiting.ts";
import { inboxOf, runGiven, stillUnread } from "./wake-given.ts";
import { printLine, stillJson } from "./output.ts";
import type { Scope } from "effect";
import { intoRunning } from "./live-delivery.ts";

const NONE_REDELIVERED = 0;

interface WakeQueue {
  readonly catchUp: Effect.Effect<void, CallFailure>;
  readonly hear: (item: InboxItem) => Effect.Effect<void>;
  readonly inRun: Effect.Effect<readonly MessageId[]>;
  readonly redeliver: Effect.Effect<number>;
  readonly standDown: Effect.Effect<void>;
  readonly stop: Effect.Effect<void>;
}

function mentionsOf(asAgent: ClientWithAgentSessionState): Effect.Effect<readonly InboxItem[], CallFailure> {
  return Effect.map(inboxOf(asAgent), (items) => Arr.filter(items, isMention));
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
  const unreadOf = stillUnread(waking.asAgent);
  const delivered = waking.during.recovery("delivered");
  return (fresh: readonly InboxItem[]): Effect.Effect<void> =>
    Effect.gen(function* deliverIntoTheRun() {
      const registration = yield* waking.latest;
      const left = yield* provided(intoRunning({ delivered, place: waking.place, registration, unreadOf })(fresh));
      yield* fork(Effect.flatMap(provided(left), requeued(hearing, fresh)));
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
