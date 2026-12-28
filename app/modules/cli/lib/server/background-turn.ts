import type { BackgroundSessions, LiveDeliveryNeeds, OpenSession } from "./live-delivery-seam.ts";
import { Effect, Option, Schedule } from "effect";
import type { ChildProcessSpawner } from "effect/process";
import type { SessionMemory } from "./session-memory.ts";
import { capped } from "./session-cap.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

interface Turn {
  readonly background: BackgroundSessions;
  readonly memory: SessionMemory;
  readonly uncapped: (reason: string) => Effect.Effect<void>;
}

const POLL = Schedule.spaced("1 second");
const UP_WITHIN = "1 minute";

function isGoing(open: Option.Option<OpenSession>): boolean {
  return Option.exists(open, ({ turn }) => turn === "going");
}

function hasStarted(open: Option.Option<OpenSession>): boolean {
  return Option.exists(open, ({ turn }) => turn !== "not-started");
}

function untilTurnOver({ background, memory, uncapped }: Turn) {
  return (session: OpenSession): Effect.Effect<boolean, never, Needs> =>
    Effect.gen(function* followTurn() {
      const { pid } = yield* capped({ memory, open: background.open, uncapped })(session);
      yield* Effect.timeoutOption(
        Effect.repeat(background.open, { schedule: POLL, until: (open) => Option.isNone(open) || hasStarted(open) }),
        UP_WITHIN,
      );
      const last = yield* Effect.repeat(background.open, { schedule: POLL, until: (open) => !isGoing(open) });
      if (Option.isSome(last)) {
        return false;
      }
      return yield* memory.wasStopped(pid);
    });
}

function stoppedByCapInTurn(turn: Turn): Effect.Effect<boolean, never, Needs> {
  const up = Effect.repeat(turn.background.open, { schedule: POLL, until: Option.isSome });
  return Effect.flatMap(Effect.timeoutOption(up, UP_WITHIN), (found) =>
    Option.match(Option.flatten(found), {
      onNone: () => Effect.succeed(false),
      onSome: untilTurnOver(turn),
    }),
  );
}

export { stoppedByCapInTurn };
