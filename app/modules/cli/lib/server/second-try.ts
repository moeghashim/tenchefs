import { Array as Arr, Effect, Option } from "effect";
import type { BackgroundSessions, LiveDeliveryNeeds } from "./live-delivery-seam.ts";
import type { EventToLog } from "./runner-log.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Spawner } from "./wake-waiting.ts";
import type { Tried } from "./live-delivery.ts";
import { idsOf } from "./wake-waiting.ts";

type Items = readonly InboxItem[];

const TRY_AGAIN_AFTER = "60 seconds";

interface Trying {
  readonly background: Option.Option<BackgroundSessions>;
  readonly deliver: (items: Items) => Effect.Effect<Tried, never, Spawner>;
  readonly record: (event: EventToLog) => Effect.Effect<void>;
  readonly unreadOf: (items: Items) => Effect.Effect<Items>;
}

interface TriedTwice {
  readonly left: Items;
  readonly unreachable: Option.Option<BackgroundSessions>;
}

function openInBackground(
  background: Option.Option<BackgroundSessions>,
): Effect.Effect<Option.Option<BackgroundSessions>, never, LiveDeliveryNeeds> {
  return Option.match(background, {
    onNone: () => Effect.succeedNone,
    onSome: (sessions) =>
      Effect.map(sessions.open, (open) =>
        Option.as(
          Option.filter(open, ({ inBackground }) => inBackground),
          sessions,
        ),
      ),
  });
}

function triedTwice({ background, deliver, record, unreadOf }: Trying) {
  function tryOnce(items: Items): Effect.Effect<TriedTwice, never, Spawner> {
    return Effect.gen(function* deliverOrFindRefusing() {
      const { left, refused } = yield* deliver(items);
      if (!refused) {
        return { left, unreachable: Option.none() };
      }
      return { left, unreachable: yield* openInBackground(background) };
    });
  }
  return (items: Items): Effect.Effect<TriedTwice, never, Spawner> =>
    Effect.gen(function* tryAgainInAMinute() {
      const first = yield* tryOnce(items);
      if (Option.isNone(first.unreachable)) {
        return first;
      }
      yield* record({ messages: idsOf(first.left), type: "live-retry" });
      const unread = yield* Effect.delay(unreadOf(first.left), TRY_AGAIN_AFTER);
      if (!Arr.isReadonlyArrayNonEmpty(unread)) {
        return { left: unread, unreachable: Option.none() };
      }
      return yield* tryOnce(unread);
    });
}

export { triedTwice };
