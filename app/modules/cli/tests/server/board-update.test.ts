import { Array as Arr, Effect, FileSystem, Function as Fn, Path, String as Str } from "effect";
import type { CliResult, CommandLineNeeds, FakeBoardOptions, ServiceHost } from "../../../testing/server.ts";
import { WebhookFake, webhookFake } from "../../../webhook-fake/server.ts";
import {
  commandLineServices,
  fakeBoard,
  namesInBoardDatabase,
  runCookout,
  seededBoardDatabase,
  serviceHost,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";

interface Updated {
  readonly calls: readonly string[];
  readonly result: CliResult;
}

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const RUNNING = "0.23.5";
const NEWER = "0.24.0";
const NEWEST = "0.25.0";
const RESTART = "systemctl --user restart cookout-board.service";
const STOP = "systemctl --user stop cookout-board.service";
const LINUX = { osRelease: "6.8.0-45-generic\n", platform: "linux" } as const;

type BoardOptions = Omit<FakeBoardOptions, "on">;

function serviceCalls(calls: readonly string[]): readonly string[] {
  return Arr.filter(calls, (call) => Str.startsWith("npm install")(call) || Str.startsWith("systemctl")(call));
}

function installs(version: string): string {
  return `npm install -g @ai-hero/cookout@${version}`;
}

function databaseOf(on: ServiceHost): string {
  return `${on.stateFolder}/board/cookout.db`;
}

function failureLeftIn(on: ServiceHost): Effect.Effect<string | null, never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) =>
    Effect.orElseSucceed(fs.readFileString(`${on.stateFolder}/board/update-failed`), Fn.constNull),
  );
}

function backupsIn(on: ServiceHost): Effect.Effect<readonly string[], never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) =>
    Effect.map(Effect.orDie(fs.readDirectory(`${on.stateFolder}/board`)), Arr.filter(Str.endsWith(".backup"))),
  );
}

const boardHost: Effect.Effect<ServiceHost, never, CommandLineNeeds | Scope.Scope> = Effect.gen(
  function* makeBoardHost() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const on = yield* serviceHost(LINUX);
    const file = databaseOf(on);
    yield* Effect.orDie(fs.makeDirectory(path.dirname(file), { recursive: true }));
    yield* seededBoardDatabase({ file, name: "grace" });
    return on;
  },
);

function breaksOn(fs: FileSystem.FileSystem, file: string): (version: string) => Effect.Effect<void> {
  return (version) => {
    if (version !== NEWER) {
      return Effect.void;
    }
    return Effect.orDie(fs.writeFileString(file, "not a database"));
  };
}

function finishedOnTheClock<Value>(
  run: Effect.Effect<Value, never, CommandLineNeeds>,
): Effect.Effect<Value, never, CommandLineNeeds> {
  const tick = Effect.andThen(TestClock.withLive(Effect.sleep("20 millis")), TestClock.adjust("5 seconds"));
  return Effect.race(run, Effect.forever(tick));
}

function updated(
  on: ServiceHost,
  { args = [], board }: { readonly args?: readonly string[]; readonly board: BoardOptions },
): Effect.Effect<Updated, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* updateBoard() {
    const { port } = yield* fakeBoard({ ...board, on });
    const run = runCookout({
      args: ["board", "update", "--port", String(port), ...args],
      env: on.env,
      runnerHost: on.host,
    });
    const result = yield* finishedOnTheClock(run);
    const calls = yield* on.calls;
    return { calls, result };
  });
}

it.effect("a healthy restart keeps the new version, with the database backed up beside it", () =>
  Effect.gen(function* healthyUpdate() {
    const on = yield* boardHost;
    const { calls, result } = yield* updated(on, { args: ["--version", NEWER], board: { runs: RUNNING } });
    const failure = yield* failureLeftIn(on);
    const backed = yield* namesInBoardDatabase(`${databaseOf(on)}.backup`);

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { backup: `${databaseOf(on)}.backup`, from: RUNNING, updated: true, version: NEWER },
    });
    expect({ backed, calls: serviceCalls(calls), failure }).toStrictEqual({
      backed: ["grace"],
      calls: [installs(NEWER), RESTART],
      failure: null,
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a restart that never answers health rolls back, restores the backup and leaves the failure", () =>
  Effect.gen(function* brokenUpdate() {
    const on = yield* boardHost;
    const fs = yield* FileSystem.FileSystem;
    const board = { broken: [NEWER], runs: RUNNING, started: breaksOn(fs, databaseOf(on)) };
    const { calls, result } = yield* updated(on, { args: ["--version", NEWER], board });
    const failure = yield* failureLeftIn(on);
    const names = yield* namesInBoardDatabase(databaseOf(on));

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_rolled_back" } } });
    expect({ calls: serviceCalls(calls), failure, names }).toStrictEqual({
      calls: [installs(NEWER), RESTART, STOP, installs(RUNNING), RESTART],
      failure: `${NEWER}\nrolled back\n`,
      names: ["grace"],
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("only the newest backup is kept, from just before the newest update", () =>
  Effect.gen(function* twoUpdates() {
    const on = yield* boardHost;
    yield* updated(on, { args: ["--version", NEWER], board: { runs: RUNNING } });
    yield* seededBoardDatabase({ file: databaseOf(on), name: "ada" });
    yield* updated(on, { args: ["--version", NEWEST], board: { runs: NEWER } });
    const backups = yield* backupsIn(on);
    const backed = yield* namesInBoardDatabase(`${databaseOf(on)}.backup`);

    expect({ backed, backups }).toStrictEqual({ backed: ["ada", "grace"], backups: ["cookout.db.backup"] });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a board that runs the version asked for changes nothing", () =>
  Effect.gen(function* alreadyThere() {
    const on = yield* boardHost;
    const { calls, result } = yield* updated(on, { args: ["--version", RUNNING], board: { runs: RUNNING } });
    const backups = yield* backupsIn(on);

    expect({ backups, calls, result: result.stdoutJson }).toStrictEqual({
      backups: [],
      calls: [],
      result: { updated: false, version: RUNNING },
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("with no board answering the health check, the update doesn't start", () =>
  Effect.gen(function* nothingAnswers() {
    const on = yield* serviceHost(LINUX);
    const result = yield* runCookout({
      args: ["board", "update", "--port", "1", "--version", NEWER],
      env: on.env,
      runnerHost: on.host,
    });
    const calls = yield* on.calls;

    expect({ calls, result }).toMatchObject({
      calls: [],
      result: { exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_not_started" } } },
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("with no version given, the update installs the newest version of the board's Release track", () =>
  Effect.gen(function* newestOfTrack() {
    const registry = yield* WebhookFake;
    yield* registry.answerWith({ latest: NEWER, next: NEWEST });
    const on = yield* boardHost;
    const { port } = yield* fakeBoard({ on, runs: RUNNING });
    const env = { ...on.env, NPM_CONFIG_REGISTRY: registry.url };
    const run = runCookout({ args: ["board", "update", "--port", String(port)], env, runnerHost: on.host });
    const result = yield* finishedOnTheClock(run);

    expect(result).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { updated: true, version: NEWER } });
  }).pipe(Effect.provide([commandLineServices, webhookFake])),
);

it.effect("a database that can't be backed up stops the update before anything is installed", () =>
  Effect.gen(function* backupFails() {
    const on = yield* boardHost;
    const fs = yield* FileSystem.FileSystem;
    yield* Effect.orDie(fs.writeFileString(databaseOf(on), "not a database"));
    const { calls, result } = yield* updated(on, { args: ["--version", NEWER], board: { runs: RUNNING } });

    expect({ calls: serviceCalls(calls), result }).toMatchObject({
      calls: [],
      result: { exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_not_started" } } },
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("with no home or state folder to find the board in, the update doesn't start", () =>
  Effect.gen(function* noHome() {
    const on = yield* serviceHost(LINUX);
    const result = yield* runCookout({
      args: ["board", "update", "--port", "1", "--version", NEWER],
      env: { PATH: on.env.PATH },
      runnerHost: on.host,
    });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_not_started" } } });
  }).pipe(Effect.provide(commandLineServices)),
);
