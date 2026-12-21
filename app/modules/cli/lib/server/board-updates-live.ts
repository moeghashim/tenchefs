import { Array as Arr, Config, Effect, FileSystem, Function as Fn, Layer, Option, Path } from "effect";
import { BoardUpdates } from "../../../releases/server.ts";
import { ChildProcessSpawner } from "effect/process";
import { RunnerHost as Host } from "./host.ts";
import { HttpServer } from "effect/http";
import type { RunnerHost } from "./host.ts";
import { boardInstalled } from "../../../config/server.ts";
import { dataFolder } from "./board-service.ts";
import { finished } from "./service-steps.ts";
import { serverUrl } from "../../../http/server.ts";
import { takenFailure } from "./board-update-steps.ts";

interface Listening {
  readonly db: string;
  readonly port: number;
}

type Argv = readonly [string, ...string[]];

const EXIT_SUCCESS = 0;
const UNIT = "cookout-board-update";
const PASSED_ON = [
  "PATH",
  "HOME",
  "COOKOUT_STATE_DIR",
  "XDG_STATE_HOME",
  "XDG_CONFIG_HOME",
  "DATABASE_URL",
  "COOKOUT_RELEASE_TRACK",
  "NPM_CONFIG_PREFIX",
  "NPM_CONFIG_REGISTRY",
] as const;
const DETACH =
  "const [program, ...args] = process.argv.slice(1);" +
  "require('node:child_process').spawn(program, args, { detached: true, stdio: 'ignore' }).unref();";

function updaterArgv(host: RunnerHost, { db, port }: Listening, version: string): readonly string[] {
  return [...host.cookout, "board", "update", "--version", version, "--port", String(port), "--db", db];
}

function setenvIfSet(name: string): Effect.Effect<readonly string[]> {
  const value = Effect.orDie(Config.option(Config.String(name)));
  return Effect.map(value, Option.match({ onNone: () => [], onSome: () => [`--setenv=${name}`] }));
}

const passedOn: Effect.Effect<readonly string[]> = Effect.map(
  Effect.forEach(PASSED_ON, setenvIfSet, { concurrency: 1 }),
  Arr.flatten,
);

function launched(host: RunnerHost, updater: readonly string[]): Effect.Effect<Argv> {
  const [node = "node"] = host.cookout;
  if (host.platform === "darwin") {
    return Effect.succeed([node, "-e", DETACH, ...updater]);
  }
  return Effect.map(
    passedOn,
    (passed): Argv => ["systemd-run", "--user", "--collect", "--quiet", `--unit=${UNIT}`, ...passed, "--", ...updater],
  );
}

function portOf(server: HttpServer.HttpServer["Service"]): Effect.Effect<number> {
  return Effect.map(Effect.provideService(serverUrl, HttpServer.HttpServer, server), (url) =>
    Number(new URL(url).port),
  );
}

function servedPort(given: number): Effect.Effect<number> {
  return Effect.flatMap(Effect.serviceOption(HttpServer.HttpServer), (served) =>
    Option.getOrElse(Option.map(served, portOf), Fn.constant(Effect.succeed(given))),
  );
}

function startedOn(listening: Listening, spawner: ChildProcessSpawner.ChildProcessSpawner["Service"]) {
  return (version: string): Effect.Effect<void, string> =>
    Effect.gen(function* startUpdater() {
      const host = yield* Host;
      const port = yield* servedPort(listening.port);
      const argv = yield* launched(host, updaterArgv(host, { ...listening, port }, version));
      const { exitCode, stderr } = yield* Effect.mapError(finished(argv), ({ message }) => message);
      if (exitCode !== EXIT_SUCCESS) {
        const [program] = argv;
        return yield* Effect.fail(`${program} exited ${String(exitCode)}: ${stderr}`);
      }
      return yield* Effect.void;
    }).pipe(Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner));
}

function boardUpdatesLive(
  listening: Listening,
): Layer.Layer<never, never, ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path> {
  return Layer.effect(
    BoardUpdates,
    Effect.gen(function* startBoardUpdates() {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const folder = yield* dataFolder;
      const takeFailure = Option.match(folder, {
        onNone: Fn.constant(Effect.succeedNone),
        onSome: (found) =>
          takenFailure(found).pipe(
            Effect.provideService(FileSystem.FileSystem, fs),
            Effect.provideService(Path.Path, path),
          ),
      });
      const start = startedOn(listening, spawner);
      return BoardUpdates.of({ start, takeFailure });
    }),
  );
}

function installedBoardUpdates(
  listening: Listening,
): Layer.Layer<never, never, ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path> {
  return Layer.unwrap(
    Effect.map(Effect.orDie(boardInstalled), (installed) => {
      if (installed) {
        return boardUpdatesLive(listening);
      }
      return Layer.empty;
    }),
  );
}

export { installedBoardUpdates };
