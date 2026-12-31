import { Array as Arr, Effect, Option } from "effect";
import type { During, Spawner } from "./wake-waiting.ts";
import { backgroundOf, liveFirst } from "./live-delivery.ts";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Recovery } from "./session-recovery.ts";
import type { RegisteredSession } from "./registrations.ts";
import type { RunPlace } from "./run-place.ts";
import { freshSession } from "./fresh-session.ts";
import { recoveryOf } from "./stuck-session.ts";
import { triedTwice } from "./second-try.ts";

type Items = readonly InboxItem[];

interface Reaching extends RegisteredSession {
  readonly during: During;
  readonly place: RunPlace;
  readonly unreadOf: (items: Items) => Effect.Effect<Items>;
}

interface Unreached {
  readonly background: ReturnType<typeof backgroundOf>;
  readonly items: Arr.NonEmptyReadonlyArray<InboxItem>;
  readonly recovery: Option.Option<Recovery>;
  readonly registration: RegisteredSession["registration"];
}

function reachSession({ during, file, place, registration, unreadOf }: Reaching) {
  const background = backgroundOf(registration);
  const reached = during.recovery;
  const tryTwice = triedTwice({
    background,
    deliver: liveFirst({ delivered: reached("delivered"), place, registration, unreadOf }),
    record: (event) => place.log.record(registration.agent, event),
    unreadOf,
  });
  return (offered: Items): Effect.Effect<Option.Option<Unreached>, never, Spawner> =>
    Effect.gen(function* deliverOrRecover() {
      const { left, unreachable } = yield* tryTwice(offered);
      if (!Arr.isReadonlyArrayNonEmpty(left)) {
        return Option.none();
      }
      const fresh = freshSession(file)(registration);
      const recovery = yield* Effect.transposeOption(
        Option.map(unreachable, (stuck) =>
          recoveryOf({ background: stuck, fresh, items: left, place, reached, registration }),
        ),
      );
      return Option.some({ background, items: left, recovery, registration });
    });
}

export { type Unreached, reachSession };
