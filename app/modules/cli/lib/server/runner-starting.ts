import { Effect, Option } from "effect";
import type { Needs, Waking } from "./runner-registrations.ts";
import type { AgentSessionStateFailure } from "./agent-session-state.ts";
import type { RunPlace } from "./run-place.ts";
import { listenAll } from "./runner-registrations.ts";
import { switchOldDefault } from "./switch-old-default.ts";

function recordStart({ log, memory }: RunPlace, agent: string): Effect.Effect<void> {
  return Effect.andThen(
    log.record(agent, { type: "runner-start" }),
    Option.match(memory.uncapped, {
      onNone: () => Effect.void,
      onSome: (reason) => log.record(agent, { reason, type: "wake-run-memory-uncapped" }),
    }),
  );
}

function startWaking({ place, registered, skipped }: Waking): Effect.Effect<void, AgentSessionStateFailure, Needs> {
  return Effect.gen(function* recordSwitchAndListen() {
    const switched = yield* Effect.forEach(
      registered,
      (found) => Effect.andThen(recordStart(place, found.registration.agent), switchOldDefault(place.log)(found)),
      { concurrency: 1 },
    );
    yield* listenAll({ place, registered: switched, skipped });
  });
}

export { startWaking };
