import type { BackgroundSessions, LiveDeliveryNeeds, OpenSession } from "./live-delivery-seam.ts";
import { Effect, Function, Option } from "effect";
import type { ChildProcessSpawner } from "effect/process";
import type { SessionMemory } from "./session-memory.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

interface Capping {
  readonly memory: SessionMemory;
  readonly open: BackgroundSessions["open"];
  readonly uncapped: (reason: string) => Effect.Effect<void>;
}

const TRIES = 5;
const LAST_TRY = 1;
const TRY_AGAIN_AFTER = "1 second";

function cappedWithin(capping: Capping, session: OpenSession, tries: number): Effect.Effect<OpenSession, never, Needs> {
  const { memory, open, uncapped } = capping;
  return Effect.gen(function* capOrTryAgain() {
    const unable = yield* memory.cap(session.pid);
    if (Option.isNone(unable)) {
      return session;
    }
    const { reason, worthAnotherTry } = unable.value;
    if (!worthAnotherTry || tries === LAST_TRY) {
      return yield* Effect.as(uncapped(reason), session);
    }
    const now = yield* Effect.delay(open, TRY_AGAIN_AFTER);
    const again = Option.getOrElse(now, Function.constant(session));
    return yield* cappedWithin(capping, again, tries - LAST_TRY);
  });
}

function capped(capping: Capping): (session: OpenSession) => Effect.Effect<OpenSession, never, Needs> {
  return (session) => cappedWithin(capping, session, TRIES);
}

function capOpenBackgroundSession(capping: Capping): Effect.Effect<void, never, Needs> {
  const open = Effect.map(
    capping.open,
    Option.filter(({ inBackground }) => inBackground),
  );
  return Effect.flatMap(open, (found) =>
    Option.match(found, {
      onNone: () => Effect.void,
      onSome: (session) => Effect.asVoid(capped({ ...capping, open })(session)),
    }),
  );
}

export { capOpenBackgroundSession, capped };
