import { Array as Arr, Duration, Effect, Option, Schedule } from "effect";
import type { BackgroundSessions, HarnessLiveDelivery, LiveDeliveryNeeds } from "./live-delivery-seam.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Registration } from "./registrations.ts";
import type { RunnerLog } from "./runner-log.ts";
import { liveDeliveryFor } from "./live-delivery-harnesses.ts";

interface Delivering {
  readonly harness: HarnessLiveDelivery;
  readonly log: RunnerLog;
  readonly registration: Registration;
  readonly unreadOf: (items: readonly InboxItem[]) => Effect.Effect<readonly InboxItem[]>;
}

type Given = readonly InboxItem[];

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

function afterPosting(delivering: Delivering, given: Given): Effect.Effect<Given> {
  return Effect.flatMap(untilAcked(delivering, given), (unread) => {
    if (Arr.isReadonlyArrayNonEmpty(unread)) {
      return fellBack(delivering, unread)("not-acked");
    }
    const { harness } = delivering.registration;
    const delivered = { harness, messages: idsOf(given), type: "delivered-live" } as const;
    return Effect.as(delivering.log.record(delivering.registration.agent, delivered), []);
  });
}

interface Asked {
  readonly log: RunnerLog;
  readonly registration: Registration;
  readonly unreadOf: Delivering["unreadOf"];
}

type Attempt = Effect.Effect<Effect.Effect<Given>, never, LiveDeliveryNeeds>;

function now(left: Effect.Effect<Given>): Effect.Effect<Effect.Effect<Given>> {
  return Effect.map(left, Effect.succeed);
}

function attempted(asked: Asked, unreachable: (given: Given) => Effect.Effect<Given>) {
  const { registration } = asked;
  const delivering = { ...asked, harness: liveDeliveryFor(registration) };
  return (given: Given): Attempt =>
    Effect.flatMap(delivering.harness.reachOf(registration), (reach) => {
      if (reach.kind === "none") {
        return now(unreachable(given));
      }
      if (reach.kind === "closed") {
        return now(fellBack(delivering, given)(reach.reason));
      }
      return Effect.matchEffect(reach.post(given), {
        onFailure: (reason) => now(fellBack(delivering, given)(reason)),
        onSuccess: () => Effect.succeed(afterPosting(delivering, given)),
      });
    });
}

function liveFirst(asked: Asked) {
  function woken(given: Given): Effect.Effect<Given> {
    return Effect.as(asked.log.record(asked.registration.agent, { messages: idsOf(given), type: "woken" }), given);
  }
  const attempt = attempted(asked, woken);
  return (given: Given): Effect.Effect<Given, never, LiveDeliveryNeeds> => Effect.flatten(attempt(given));
}

function intoRunning(asked: Asked): (given: Given) => Attempt {
  return attempted(asked, Effect.succeed);
}

function refusedAsBusy(registration: Registration): (output: string) => boolean {
  return liveDeliveryFor(registration).refusedAsBusy;
}

function backgroundOf(registration: Registration): Option.Option<BackgroundSessions> {
  return liveDeliveryFor(registration).backgroundOf(registration);
}

export { backgroundOf, intoRunning, liveFirst, refusedAsBusy };
