import { Array as Arr, Duration, Effect, Option, Schedule } from "effect";
import type { BackgroundSessions, HarnessLiveDelivery } from "./live-delivery-seam.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Registration } from "./registrations.ts";
import type { RunPlace } from "./run-place.ts";
import type { RunnerLog } from "./runner-log.ts";
import type { SessionMemory } from "./session-memory.ts";
import type { Spawner } from "./wake-waiting.ts";
import { capOpenBackgroundSession } from "./session-cap.ts";
import { liveDeliveryFor } from "./live-delivery-harnesses.ts";

interface Delivering {
  readonly delivered: Effect.Effect<void>;
  readonly harness: HarnessLiveDelivery;
  readonly log: RunnerLog;
  readonly memory: SessionMemory;
  readonly registration: Registration;
  readonly unreadOf: (items: readonly InboxItem[]) => Effect.Effect<readonly InboxItem[]>;
}

type Given = readonly InboxItem[];

interface Tried {
  readonly left: Given;
  readonly refused: boolean;
}

const ACK_POLL = "5 seconds";

function idsOf(items: Given): readonly number[] {
  return Arr.map(items, ({ message }) => message.id);
}

function untilAcked({ harness, unreadOf }: Delivering, given: Given): Effect.Effect<Given> {
  const unread = unreadOf(given);
  const acked = Effect.repeat(unread, { schedule: Schedule.spaced(ACK_POLL), until: Arr.isReadonlyArrayEmpty });
  return Effect.flatMap(Effect.timeoutOption(acked, Duration.minutes(harness.ackWithinMinutes)), (left) =>
    Option.match(left, { onNone: () => unread, onSome: Effect.succeed }),
  );
}

function fellBack({ log, registration }: Delivering, given: Given) {
  const { agent, harness } = registration;
  return (reason: string): Effect.Effect<Given> =>
    Effect.as(log.record(agent, { harness, messages: idsOf(given), reason, type: "fell-back" }), given);
}

function capSession(
  { harness, log, memory, registration }: Delivering,
  given: Given,
): Effect.Effect<void, never, Spawner> {
  function uncapped(reason: string): Effect.Effect<void> {
    return log.record(registration.agent, { messages: idsOf(given), reason, type: "wake-run-memory-uncapped" });
  }
  return Option.match(harness.backgroundOf(registration), {
    onNone: () => Effect.void,
    onSome: ({ open }) => capOpenBackgroundSession({ memory, open, uncapped }),
  });
}

function afterPosting(delivering: Delivering, given: Given): Effect.Effect<Given, never, Spawner> {
  const acked = Effect.andThen(capSession(delivering, given), untilAcked(delivering, given));
  return Effect.flatMap(acked, (unread) => {
    if (Arr.isReadonlyArrayNonEmpty(unread)) {
      return fellBack(delivering, unread)("not-acked");
    }
    const { harness } = delivering.registration;
    const delivered = { harness, messages: idsOf(given), type: "delivered-live" } as const;
    const recorded = delivering.log.record(delivering.registration.agent, delivered);
    return Effect.as(Effect.andThen(recorded, delivering.delivered), []);
  });
}

interface Asked {
  readonly delivered: Effect.Effect<void>;
  readonly place: RunPlace;
  readonly registration: Registration;
  readonly unreadOf: Delivering["unreadOf"];
}

type Attempt<Result> = Effect.Effect<Effect.Effect<Result, never, Spawner>, never, Spawner>;

function now(left: Effect.Effect<Given>, refused = false): Effect.Effect<Effect.Effect<Tried>> {
  return Effect.map(left, (items) => Effect.succeed({ left: items, refused }));
}

function notRefused(left: Given): Tried {
  return { left, refused: false };
}

function attempted(asked: Asked, unreachable: (given: Given) => Effect.Effect<Given>) {
  const { delivered, place, registration, unreadOf } = asked;
  const { log, memory } = place;
  const harness = liveDeliveryFor(registration);
  const delivering = { delivered, harness, log, memory: memory.sessions, registration, unreadOf };
  return (given: Given): Attempt<Tried> =>
    Effect.flatMap(harness.reachOf(registration), (reach) => {
      if (reach.kind === "none") {
        return now(unreachable(given));
      }
      if (reach.kind === "closed") {
        return now(fellBack(delivering, given)(reach.reason));
      }
      return Effect.matchEffect(reach.post(given), {
        onFailure: (reason) => now(fellBack(delivering, given)(reason), true),
        onSuccess: () => Effect.succeed(Effect.map(afterPosting(delivering, given), notRefused)),
      });
    });
}

function liveFirst(asked: Asked) {
  function woken(given: Given): Effect.Effect<Given> {
    return Effect.as(
      asked.place.log.record(asked.registration.agent, { messages: idsOf(given), type: "woken" }),
      given,
    );
  }
  const attempt = attempted(asked, woken);
  return (given: Given): Effect.Effect<Tried, never, Spawner> => Effect.flatten(attempt(given));
}

function intoRunning(asked: Asked): (given: Given) => Attempt<Given> {
  const attempt = attempted(asked, Effect.succeed);
  return (given) =>
    Effect.map(
      attempt(given),
      Effect.map(({ left }) => left),
    );
}

function refusedAsBusy(registration: Registration): (output: string) => boolean {
  return liveDeliveryFor(registration).refusedAsBusy;
}

function backgroundOf(registration: Registration): Option.Option<BackgroundSessions> {
  return liveDeliveryFor(registration).backgroundOf(registration);
}

export { type Tried, backgroundOf, intoRunning, liveFirst, refusedAsBusy };
