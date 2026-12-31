import type { Beside, Woken } from "./wake-run-command.ts";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { Effect, Option, Stream } from "effect";
import type { LiveDeliveryNeeds, RunBeside, WakeCommand } from "./live-delivery-seam.ts";
import { runEnvironment } from "./wake-run-command.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

const SUCCESS = 0;
const WITHIN = "30 seconds";
const FORCE_KILL_AFTER = "5 seconds";

function commandBeside(woken: Beside, command: WakeCommand): Effect.Effect<ChildProcess.Command> {
  const { place, registration } = woken;
  const [program, ...args] = place.memory.detached(command);
  return Effect.map(runEnvironment(woken), (env) =>
    ChildProcess.make(program, args, {
      cwd: registration.directory,
      env,
      extendEnv: false,
      forceKillAfter: FORCE_KILL_AFTER,
      stdin: "ignore",
    }),
  );
}

function runBeside(woken: Beside): Effect.Effect<RunBeside, never, Needs> {
  return Effect.map(ChildProcessSpawner.ChildProcessSpawner, (spawner) => (command) => {
    const exitCode = Effect.scoped(
      Effect.gen(function* runToItsEnd() {
        const made = yield* commandBeside(woken, command);
        const handle = yield* spawner.spawn(made);
        yield* Effect.forkScoped(Effect.ignore(Stream.runDrain(handle.all)));
        return yield* handle.exitCode;
      }),
    );
    return Effect.map(Effect.option(Effect.timeout(exitCode, WITHIN)), Option.contains(SUCCESS));
  });
}

function problemOf(woken: Woken) {
  return (output: string): Effect.Effect<Option.Option<string>, never, Needs> =>
    Option.match(woken.background, {
      onNone: () => Effect.succeedNone,
      onSome: ({ problemIn }) => Effect.flatMap(runBeside(woken), problemIn(output)),
    });
}

export { problemOf, runBeside };
