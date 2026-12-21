import { Array as Arr, Effect, FileSystem, Function as Fn, Redacted, String as Str } from "effect";
import type { CliResult, CommandLineNeeds, FakeBoardOptions, ServiceHost } from "../../../testing/server.ts";
import {
  commandLineServices,
  fakeBoard,
  freshPostgresDatabase,
  onPostgresDatabase,
  runCookout,
  serviceHost,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";

interface Updated {
  readonly backups: readonly string[];
  readonly calls: readonly string[];
  readonly failure: unknown;
  readonly result: CliResult;
}

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const RUNNING = "0.23.5";
const NEWER = "0.24.0";
const RESTART = "systemctl --user restart cookout-board.service";
const STOP = "systemctl --user stop cookout-board.service";
const LINUX = { osRelease: "6.8.0-45-generic\n", platform: "linux" } as const;
const MIGRATION = "UPDATE schema_version SET version = version + 1";

function installs(version: string): string {
  return `npm install -g @ai-hero/cookout@${version}`;
}

function serviceCalls(calls: readonly string[]): readonly string[] {
  return Arr.filter(calls, (call) => Str.startsWith("npm install")(call) || Str.startsWith("systemctl")(call));
}

function leftIn(on: ServiceHost): Effect.Effect<Pick<Updated, "backups" | "failure">, never, FileSystem.FileSystem> {
  return Effect.gen(function* readBoardFolder() {
    const fs = yield* FileSystem.FileSystem;
    const folder = `${on.stateFolder}/board`;
    const files = yield* Effect.orElseSucceed(fs.readDirectory(folder), () => []);
    const failure = yield* Effect.orElseSucceed(fs.readFileString(`${folder}/update-failed`), Fn.constNull);
    return { backups: Arr.filter(files, Str.endsWith(".backup")), failure };
  });
}

function onTheClock<Value>(
  run: Effect.Effect<Value, never, CommandLineNeeds>,
): Effect.Effect<Value, never, CommandLineNeeds> {
  const tick = Effect.andThen(TestClock.withLive(Effect.sleep("20 millis")), TestClock.adjust("5 seconds"));
  return Effect.race(run, Effect.forever(tick));
}

function updatedOnPostgres(
  board: (url: Redacted.Redacted) => Omit<FakeBoardOptions, "on">,
): Effect.Effect<Updated, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* updateOnPostgres() {
    const url = yield* Effect.orDie(freshPostgresDatabase);
    const on = yield* serviceHost(LINUX);
    const { port } = yield* fakeBoard({ ...board(url), on });
    const result = yield* onTheClock(
      runCookout({
        args: ["board", "update", "--port", String(port), "--version", NEWER],
        env: { ...on.env, DATABASE_URL: Redacted.value(url) },
        runnerHost: on.host,
      }),
    );
    const calls = yield* on.calls;
    const left = yield* leftIn(on);
    return { ...left, calls: serviceCalls(calls), result };
  });
}

function migratesOn(url: Redacted.Redacted): (version: string) => Effect.Effect<void> {
  return (version) => {
    if (version !== NEWER) {
      return Effect.void;
    }
    return Effect.orDie(TestClock.withLive(onPostgresDatabase({ statements: [MIGRATION], url })));
  };
}

it.effect("on Postgres, a healthy restart keeps the new version and takes no backup", () =>
  Effect.gen(function* healthyOnPostgres() {
    const { backups, calls, failure, result } = yield* updatedOnPostgres(() => ({ runs: RUNNING }));

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { from: RUNNING, updated: true, version: NEWER },
    });
    expect({ backup: result.stdoutJson, backups, calls, failure }).toMatchObject({
      backups: [],
      calls: [installs(NEWER), RESTART],
      failure: null,
    });
    expect(result.stdoutJson).not.toHaveProperty("backup");
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("on Postgres, a restart that never answers health with no migration run rolls back", () =>
  Effect.gen(function* rollsBackOnPostgres() {
    const { calls, failure, result } = yield* updatedOnPostgres(() => ({ broken: [NEWER], runs: RUNNING }));

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_rolled_back" } } });
    expect({ calls, failure }).toStrictEqual({
      calls: [installs(NEWER), RESTART, STOP, installs(RUNNING), RESTART],
      failure: `${NEWER}\nrolled back\n`,
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("on Postgres, a restart that never answers health after a migration stays on the new version", () =>
  Effect.gen(function* staysOnPostgres() {
    const { calls, failure, result } = yield* updatedOnPostgres((url) => ({
      broken: [NEWER],
      runs: RUNNING,
      started: migratesOn(url),
    }));

    expect(result).toMatchObject({
      exitCode: EXIT_FAILURE,
      stderrJson: { error: { code: "update_kept_after_migration" } },
    });
    expect({ calls, failure }).toStrictEqual({
      calls: [installs(NEWER), RESTART],
      failure: `${NEWER}\nmigrated\n`,
    });
  }).pipe(Effect.provide(commandLineServices)),
);
