import { Array as Arr, Effect, Function, Option, String as Str, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ServiceName } from "./runner-host.ts";
import { pathVariable } from "../../../config/server.ts";

type Argv = readonly [string, ...string[]];

interface Done {
  readonly argv: Argv;
  readonly prints: string;
}

interface Step {
  readonly argv: Argv;
  readonly mayFail: boolean;
  readonly skipWhen?: Done;
}

type Spawner = ChildProcessSpawner.ChildProcessSpawner;

const EXIT_SUCCESS = 0;
const BUS_ERROR = "Failed to connect to bus";

interface Finished {
  readonly command: string;
  readonly exitCode: number;
  readonly stderr: string;
  readonly stdout: string;
}

function busMissing(command: string, name: ServiceName): CallFailure {
  return {
    code: "systemd_user_bus_missing",
    message:
      `${command} couldn't reach your systemd (${BUS_ERROR}). On WSL2 that lasts until linger is on: install has ` +
      "run `loginctl enable-linger`, so run `wsl.exe --shutdown` in Windows, open WSL again, and run cookout " +
      `${name} install again.`,
  };
}

function commandFailed({ command, detail }: { readonly command: string; readonly detail: string }): CallFailure {
  return { code: "service_command_failed", message: `${command} failed: ${detail}` };
}

function must(...argv: Argv): Step {
  return { argv, mayFail: false };
}

function enableLinger(uid: number): Step {
  const lingerOn = { argv: ["loginctl", "show-user", String(uid), "-p", "Linger"] as const, prints: "Linger=yes" };
  return { ...must("loginctl", "enable-linger"), skipWhen: lingerOn };
}

function failedWith(command: string) {
  return (error: { readonly message: string }): CallFailure => commandFailed({ command, detail: error.message });
}

function textOf<Failure>(stream: Stream.Stream<Uint8Array, Failure>): Effect.Effect<string> {
  return Effect.orElseSucceed(Stream.mkString(Stream.decodeText(stream)), Function.constant(""));
}

function finished(argv: Argv): Effect.Effect<Finished, CallFailure, Spawner> {
  const command = Arr.join(argv, " ");
  return Effect.scoped(
    Effect.gen(function* runServiceCommand() {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const path = yield* Effect.orDie(pathVariable);
      const [program, ...args] = argv;
      const run = ChildProcess.make(program, args, { env: { PATH: path }, extendEnv: true });
      const handle = yield* spawner.spawn(run);
      const [stdout, stderr, exitCode] = yield* Effect.all(
        [textOf(handle.stdout), textOf(handle.stderr), handle.exitCode],
        { concurrency: "unbounded" },
      );
      return { command, exitCode, stderr: Str.trim(stderr), stdout };
    }),
  ).pipe(Effect.mapError(failedWith(command)));
}

function judged(name: ServiceName) {
  return ({ command, exitCode, stderr }: Finished): Effect.Effect<string, CallFailure> => {
    if (exitCode === EXIT_SUCCESS) {
      return Effect.succeed(command);
    }
    if (Str.includes(BUS_ERROR)(stderr)) {
      return Effect.fail(busMissing(command, name));
    }
    return Effect.fail(commandFailed({ command, detail: `exit code ${String(exitCode)}: ${stderr}` }));
  };
}

function ranStep({ argv, mayFail }: Step, name: ServiceName): Effect.Effect<string, CallFailure, Spawner> {
  const ran = Effect.flatMap(finished(argv), judged(name));
  if (mayFail) {
    return Effect.orElseSucceed(ran, () => Arr.join(argv, " "));
  }
  return ran;
}

function alreadyDone({ argv, prints }: Done): Effect.Effect<boolean, never, Spawner> {
  const said = Effect.map(finished(argv), ({ exitCode, stdout }) => {
    const lines = Arr.map(Str.split("\n")(stdout), Str.trim);
    return exitCode === EXIT_SUCCESS && Arr.contains(lines, prints);
  });
  return Effect.orElseSucceed(said, Function.constFalse);
}

function runStep(step: Step, name: ServiceName): Effect.Effect<readonly string[], CallFailure, Spawner> {
  return Option.match(Option.fromNullishOr(step.skipWhen), {
    onNone: () => Effect.map(ranStep(step, name), Arr.of),
    onSome: (done) =>
      Effect.flatMap(alreadyDone(done), (skip) => {
        const checked = Arr.join(done.argv, " ");
        if (skip) {
          return Effect.succeed([checked]);
        }
        return Effect.map(ranStep(step, name), (ran) => [checked, ran]);
      }),
  });
}

function runSteps({
  name,
  steps,
}: {
  readonly name: ServiceName;
  readonly steps: readonly Step[];
}): Effect.Effect<readonly string[], CallFailure, Spawner> {
  return Effect.map(
    Effect.forEach(steps, (step) => runStep(step, name), { concurrency: 1 }),
    Arr.flatten,
  );
}

export { type Step, commandFailed, enableLinger, finished, must, runSteps };
