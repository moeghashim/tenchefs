import { Array as Arr, Effect, Function, Option } from "effect";
import type { CallFailure, ClientWithAgentSessionState } from "./adapters/sdk.ts";
import type { During, Spawner, Waiting } from "./wake-waiting.ts";
import { SESSION_BUSY, wakeRun } from "./wake-run.ts";
import { backgroundOf, liveFirst, refusedAsBusy } from "./live-delivery.ts";
import {
  doneRunning,
  idsOf,
  undeliveredAmong,
  unreadAmong,
  withInRun,
  withRetried,
  withSpent,
} from "./wake-waiting.ts";
import type { BackgroundSessions } from "./live-delivery-seam.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Registration } from "./registrations.ts";
import type { RunFailure } from "./wake-run-failure.ts";
import type { RunPlace } from "./run-place.ts";
import { callClient } from "./adapters/sdk.ts";

interface Waking {
  readonly asAgent: ClientWithAgentSessionState;
  readonly during: During;
  readonly latest: Effect.Effect<Registration>;
  readonly place: RunPlace;
  readonly registration: Registration;
}

function inboxOf(asAgent: ClientWithAgentSessionState): Effect.Effect<readonly InboxItem[], CallFailure> {
  return Effect.map(callClient((client) => client.inbox())(asAgent), ({ items }) => items);
}

function stillUnread(asAgent: ClientWithAgentSessionState) {
  return (items: readonly InboxItem[]): Effect.Effect<readonly InboxItem[]> =>
    inboxOf(asAgent).pipe(
      Effect.map(unreadAmong(items)),
      Effect.orElseSucceed(() => items),
    );
}

interface Queued extends Waking {
  readonly change: (next: (waiting: Waiting) => Waiting) => Effect.Effect<Waiting>;
  readonly claim: (
    next: (waiting: Waiting) => readonly [readonly InboxItem[], Waiting],
  ) => Effect.Effect<readonly InboxItem[]>;
  readonly take: Effect.Effect<readonly InboxItem[]>;
}

interface Given {
  readonly background: Option.Option<BackgroundSessions>;
  readonly items: Arr.NonEmptyReadonlyArray<InboxItem>;
  readonly registration: Registration;
}

function spentBy({ memoryCap }: RunFailure, items: readonly InboxItem[]): (waiting: Waiting) => Waiting {
  return Option.match(memoryCap, { onNone: () => Function.identity, onSome: () => withSpent(items) });
}

function settledBy({ change, during }: Queued, items: readonly InboxItem[]) {
  function failedBy(failure: RunFailure): Effect.Effect<void> {
    const undelivered = Effect.map(change(spentBy(failure, items)), undeliveredAmong(items));
    return Effect.flatMap(undelivered, (left) => during.failed(failure, items, left));
  }
  return (failure: Option.Option<RunFailure>): Effect.Effect<void> =>
    Option.match(failure, { onNone: () => during.ended, onSome: failedBy });
}

function runAndRetry(queued: Queued, { background, items, registration }: Given): Effect.Effect<void, never, Spawner> {
  const { asAgent, change, during, place } = queued;
  const settle = settledBy(queued, items);
  return Effect.gen(function* runThenRequeue() {
    const run = Effect.ensuring(
      wakeRun({ background, items, place, refusedAsBusy: refusedAsBusy(registration), registration, settle }),
      change(doneRunning),
    );
    yield* Effect.andThen(change(withInRun(items)), during.started);
    yield* Effect.onInterrupt(run, () => during.ended);
    const unread = yield* stillUnread(asAgent)(items);
    yield* change(withRetried(unread));
  });
}

function leftToOpenSession({ change, place }: Queued, { items, registration }: Given): Effect.Effect<void> {
  const skipped = { messages: idsOf(items), reason: SESSION_BUSY, type: "skip" } as const;
  const requeued = Effect.asVoid(change(withRetried(items)));
  return Effect.andThen(place.log.record(registration.agent, skipped), requeued);
}

function isOpen({ background }: Given): Effect.Effect<boolean, never, Spawner> {
  return Option.match(background, {
    onNone: () => Effect.succeed(false),
    onSome: ({ open }) => Effect.map(open, Option.isSome),
  });
}

function clearLeftovers(
  { place }: Queued,
  { background, items, registration }: Given,
): Effect.Effect<void, never, Spawner> {
  const cleared = Option.match(background, {
    onNone: () => Effect.succeed([]),
    onSome: (given) => given.clearLeftovers,
  });
  return Effect.flatMap(
    cleared,
    Effect.forEach(
      (moved) => place.log.record(registration.agent, { ...moved, messages: idsOf(items), type: "session-file-moved" }),
      { concurrency: 1, discard: true },
    ),
  );
}

function runGiven(queued: Queued) {
  const { asAgent, latest, place } = queued;
  return (offered: readonly InboxItem[]): Effect.Effect<void, never, Spawner> =>
    Effect.gen(function* liveOrRun() {
      const registration = yield* latest;
      const items = yield* liveFirst({
        log: place.log,
        registration,
        unreadOf: stillUnread(asAgent),
      })(offered);
      if (!Arr.isReadonlyArrayNonEmpty(items)) {
        return;
      }
      const given = { background: backgroundOf(registration), items, registration };
      const open = yield* isOpen(given);
      if (open) {
        yield* leftToOpenSession(queued, given);
        return;
      }
      yield* Effect.andThen(clearLeftovers(queued, given), runAndRetry(queued, given));
    });
}

export { type Queued, type Waking, inboxOf, runGiven, stillUnread };
