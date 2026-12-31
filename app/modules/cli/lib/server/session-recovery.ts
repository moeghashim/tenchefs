import { Effect, Exit, Option, Result } from "effect";
import type { ChildProcessSpawner } from "effect/process";
import type { EventToLog } from "./runner-log.ts";
import type { FreshSession } from "./fresh-session.ts";
import type { LiveDeliveryNeeds } from "./live-delivery-seam.ts";
import type { RecoveryStep } from "../../../presence/index.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

interface Recovery {
  readonly canResume: boolean;
  readonly fresh: Effect.Effect<Option.Option<FreshSession>, never, LiveDeliveryNeeds>;
  readonly reached: (step: RecoveryStep) => Effect.Effect<void>;
  readonly record: (event: EventToLog) => Effect.Effect<void>;
}

interface Failed {
  readonly message: string;
}

interface Recovering<Up> {
  readonly isUp: (up: Up) => boolean;
  readonly recovery: Recovery;
  readonly resumed: Effect.Effect<Up, Failed, Needs>;
  readonly startFresh: (fresh: FreshSession) => Effect.Effect<Up, Failed, Needs>;
}

const NO_FRESH_SESSION: Failed = {
  message: "The runner couldn't resume my session, and my wake command has no --resume to start a new one from.",
};

function notRecovered({ reached, record }: Recovery): Effect.Effect<void> {
  return Effect.andThen(record({ type: "not-recovered" }), reached("not recovered"));
}

function startedFresh<Up>({ isUp, recovery, startFresh }: Recovering<Up>): Effect.Effect<Up, Failed, Needs> {
  const { reached, record } = recovery;
  return Effect.gen(function* startNewSession() {
    const fresh = yield* Effect.flatMap(recovery.fresh, (made) =>
      Effect.mapError(Effect.fromOption(made), () => NO_FRESH_SESSION),
    );
    const up = yield* Effect.onExit(startFresh(fresh), (exit) => {
      const isStarted = Option.exists(Exit.getSuccess(exit), isUp);
      return Effect.asVoid(Effect.when(fresh.drop, Effect.succeed(!isStarted)));
    });
    if (!isUp(up)) {
      yield* notRecovered(recovery);
      return up;
    }
    yield* fresh.keep;
    yield* record({ session: String(fresh.registration.sessionId), type: "session-started-fresh" });
    yield* record({ reason: "started fresh", type: "recovered" });
    yield* reached("started fresh");
    return up;
  }).pipe(Effect.tapError(() => notRecovered(recovery)));
}

function whyNotResumed(canResume: boolean): Pick<EventToLog, "reason"> {
  if (canResume) {
    return {};
  }
  return { reason: "still-open" };
}

function recovering<Up>(asked: Recovering<Up>): Effect.Effect<Up, Failed, Needs> {
  const { isUp, recovery, resumed } = asked;
  const { canResume, reached, record } = recovery;
  return Effect.gen(function* resumeOrStartFresh() {
    const tried = yield* Effect.result(Effect.when(resumed, Effect.succeed(canResume)));
    const up = Option.filter(Option.flatten(Result.getSuccess(tried)), isUp);
    if (Option.isSome(up)) {
      yield* record({ reason: "resumed", type: "recovered" });
      yield* reached("resumed");
      return up.value;
    }
    yield* record({ ...whyNotResumed(canResume), type: "resume-failed" });
    return yield* startedFresh(asked);
  });
}

export { type Recovery, recovering };
