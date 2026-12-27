import { Array as Arr, Effect, FileSystem, Function, Option, Path, Predicate, String as Str } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { cappingSessions, uncappedSessions } from "./session-memory.ts";
import { dbusSessionBusAddress, pathVariable, xdgRuntimeDir } from "../../../config/server.ts";
import type { SessionMemory } from "./session-memory.ts";

interface ExitFailure {
  readonly cause?: unknown;
  readonly reason: { readonly method: string };
}

interface WakeRunMemory {
  readonly cap: Option.Option<string>;
  readonly command: (wakeCommand: Arr.NonEmptyReadonlyArray<string>) => Arr.NonEmptyReadonlyArray<string>;
  readonly detached: (command: Arr.NonEmptyReadonlyArray<string>) => Arr.NonEmptyReadonlyArray<string>;
  readonly environment: readonly (readonly [string, string])[];
  readonly sessions: SessionMemory;
  readonly stoppedByCap: (failure: ExitFailure) => boolean;
  readonly uncapped: Option.Option<string>;
}

interface Probing {
  readonly cap: string;
  readonly program: string;
}

const SYSTEMD_RUN = "systemd-run";
const PATH_SEPARATOR = ":";
const SCOPE = ["--user", "--scope", "--quiet"] as const;
const SUCCESS = 0;
const KILLED = "'SIGKILL'";

function scopeArguments(cap: string): readonly string[] {
  return [...SCOPE, "-p", `MemoryMax=${cap}`, "-p", "MemorySwapMax=0", "-p", "OOMPolicy=kill"];
}

function uncappedBecause(reason: string): WakeRunMemory {
  return {
    cap: Option.none(),
    command: Function.identity,
    detached: Function.identity,
    environment: [],
    sessions: uncappedSessions,
    stoppedByCap: Function.constFalse,
    uncapped: Option.some(reason),
  };
}

function killedBySignal(failure: ExitFailure): boolean {
  return (
    failure.reason.method === "exitCode" &&
    Predicate.isError(failure.cause) &&
    Str.endsWith(KILLED)(failure.cause.message)
  );
}

const onPath: Effect.Effect<Option.Option<string>, never, FileSystem.FileSystem | Path.Path> = Effect.gen(
  function* findSystemdRun() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const search = yield* Effect.orDie(pathVariable);
    const candidates = Arr.map(Arr.filter(Str.split(PATH_SEPARATOR)(search), Str.isNonEmpty), (folder) =>
      path.join(folder, SYSTEMD_RUN),
    );
    return yield* Effect.findFirst(candidates, (file) => Effect.orElseSucceed(fs.exists(file), Function.constFalse));
  },
);

function cappedWith({ cap, program }: Probing): Effect.Effect<WakeRunMemory, never, Path.Path> {
  return Effect.gen(function* busEnvironment() {
    const runtime = yield* xdgRuntimeDir;
    const bus = yield* dbusSessionBusAddress;
    const sessions = yield* cappingSessions({ cap, program });
    const environment = Arr.filter(
      [
        ["XDG_RUNTIME_DIR", runtime],
        ["DBUS_SESSION_BUS_ADDRESS", bus],
      ] as const,
      ([, value]) => Str.isNonEmpty(value),
    );
    return {
      cap: Option.some(cap),
      command: (wakeCommand: Arr.NonEmptyReadonlyArray<string>) =>
        Arr.prepend([...scopeArguments(cap), "--", ...wakeCommand], program),
      detached: (command: Arr.NonEmptyReadonlyArray<string>) => Arr.prepend([...SCOPE, "--", ...command], program),
      environment,
      sessions,
      stoppedByCap: killedBySignal,
      uncapped: Option.none(),
    };
  }).pipe(Effect.orDie);
}

function probed(
  probing: Probing,
): Effect.Effect<WakeRunMemory, never, ChildProcessSpawner.ChildProcessSpawner | Path.Path> {
  const probe = ChildProcess.make(probing.program, [...scopeArguments(probing.cap), "--", "true"], { extendEnv: true });
  const exitCode = Effect.scoped(
    Effect.gen(function* probeExitCode() {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const handle = yield* spawner.spawn(probe);
      return yield* handle.exitCode;
    }),
  );
  return Effect.flatMap(Effect.option(exitCode), (exited) =>
    Option.match(exited, {
      onNone: () => Effect.succeed(uncappedBecause(`${SYSTEMD_RUN} couldn't start`)),
      onSome: (code) => {
        if (code === SUCCESS) {
          return cappedWith(probing);
        }
        return Effect.succeed(
          uncappedBecause(`${SYSTEMD_RUN} --user exited ${String(code)}: no systemd user session to cap runs in`),
        );
      },
    }),
  );
}

function wakeRunMemoryOf(
  cap: string,
): Effect.Effect<WakeRunMemory, never, ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path> {
  return Effect.flatMap(onPath, (found) =>
    Option.match(found, {
      onNone: () => Effect.succeed(uncappedBecause(`${SYSTEMD_RUN} isn't on PATH`)),
      onSome: (program) => probed({ cap, program }),
    }),
  );
}

export { type WakeRunMemory, wakeRunMemoryOf };
