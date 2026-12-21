import { Effect, FileSystem, Function as Fn, Option, Path, Redacted, String as Str } from "effect";
import type { Installed, ServiceKind, Uninstalled } from "./user-service.ts";
import { installService, uninstallService } from "./user-service.ts";
import { isSecretsKey, newSecretsKey } from "../../../secrets/server.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ChildProcessSpawner } from "effect/process";
import { npmFolderWritable } from "./npm-folder.ts";
import { secretsKeyText } from "../../../config/server.ts";
import { stateFolderPath } from "./state-folder.ts";

type ReleaseTrack = "latest" | "next";

interface BoardSettings {
  readonly port: number;
  readonly publicUrl: string;
  readonly track: ReleaseTrack;
}

interface BoardInstalled extends Installed {
  readonly caddy: readonly string[];
  readonly database: string;
  readonly track: ReleaseTrack;
}

interface BoardUninstalled extends Uninstalled {
  readonly kept: string;
}

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

const DATA_FOLDER = "board";
const DATABASE = "cookout.db";
const KEY_FILE = "secrets-key";
const LOG = "board.log";
const PRIVATE_FILE = 0o600;
const PRIVATE_FOLDER = 0o700;
const EXAMPLE_HOST = "board.example.com";
const NO_KEY = Redacted.make("");
const UNINSTALL_SETTINGS: BoardSettings = { port: 0, publicUrl: "", track: "latest" };

function hostOf(publicUrl: string): string {
  const parsed = Option.liftThrowable((url: string) => new URL(url).host)(publicUrl);
  return Option.getOrElse(Option.filter(parsed, Str.isNonEmpty), () => EXAMPLE_HOST);
}

function caddyLines({ port, publicUrl }: BoardSettings): readonly string[] {
  return [`${hostOf(publicUrl)} {`, `  reverse_proxy localhost:${String(port)}`, "}"];
}

function startArgs({ port, publicUrl }: BoardSettings, database: string): readonly string[] {
  const args = ["board", "start", "--port", String(port), "--db", database];
  if (Str.isEmpty(publicUrl)) {
    return args;
  }
  return [...args, "--public-url", publicUrl];
}

function boardService(settings: BoardSettings, key: Redacted.Redacted): ServiceKind {
  return {
    fileMode: PRIVATE_FILE,
    label: "dev.cookout.board",
    name: "board",
    settings: ({ cookout, path, stateFolder }) => {
      const data = path.join(stateFolder, DATA_FOLDER);
      return Effect.succeed({
        args: startArgs(settings, path.join(data, DATABASE)),
        cookout,
        description: "cookout board: the board's server",
        environment: {
          COOKOUT_BOARD_INSTALLED: "true",
          COOKOUT_RELEASE_TRACK: settings.track,
          COOKOUT_SECRETS_KEY: Redacted.value(key),
        },
        folders: [stateFolder, data],
        log: path.join(stateFolder, LOG),
      });
    },
    unit: "cookout-board.service",
  };
}

function keptKey(file: string): Effect.Effect<Redacted.Redacted, never, FileSystem.FileSystem> {
  return Effect.gen(function* readOrMakeKey() {
    const fs = yield* FileSystem.FileSystem;
    const kept = yield* Effect.option(fs.readFileString(file));
    const given = yield* Effect.orDie(secretsKeyText);
    const found = Option.filter(
      Option.orElse(Option.map(kept, Str.trim), () => Option.some(given)),
      isSecretsKey,
    );
    if (Option.isSome(found)) {
      return Redacted.make(found.value);
    }
    return yield* newSecretsKey;
  });
}

function keyFor(data: string): Effect.Effect<Redacted.Redacted, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* keepKey() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const file = path.join(data, KEY_FILE);
    yield* Effect.orDie(fs.makeDirectory(data, { mode: PRIVATE_FOLDER, recursive: true }));
    const key = yield* keptKey(file);
    yield* Effect.orDie(fs.writeFileString(file, `${Redacted.value(key)}\n`, { mode: PRIVATE_FILE }));
    yield* Effect.orDie(fs.chmod(file, PRIVATE_FILE));
    return key;
  });
}

const dataFolder: Effect.Effect<Option.Option<string>, never, Path.Path> = Effect.gen(function* findDataFolder() {
  const path = yield* Path.Path;
  const state = yield* stateFolderPath;
  return Option.map(state, (folder) => path.join(folder, DATA_FOLDER));
});

function boardInstall(settings: BoardSettings): Effect.Effect<BoardInstalled, CallFailure, Needs> {
  return Effect.gen(function* installBoard() {
    const path = yield* Path.Path;
    yield* npmFolderWritable;
    const data = yield* dataFolder;
    const key = yield* Option.match(data, { onNone: Fn.constant(Effect.succeed(NO_KEY)), onSome: keyFor });
    const installed = yield* installService(boardService(settings, key));
    const database = Option.getOrElse(
      Option.map(data, (folder) => path.join(folder, DATABASE)),
      Fn.constant(""),
    );
    return { ...installed, caddy: caddyLines(settings), database, track: settings.track };
  });
}

const boardUninstall: Effect.Effect<BoardUninstalled, CallFailure, Needs> = Effect.gen(function* uninstallBoard() {
  const removed = yield* uninstallService(boardService(UNINSTALL_SETTINGS, NO_KEY));
  const data = yield* dataFolder;
  return { ...removed, kept: Option.getOrElse(data, Fn.constant("")) };
});

const installedBoard: ServiceKind = boardService(UNINSTALL_SETTINGS, NO_KEY);

function databaseIn(folder: string): Effect.Effect<string, never, Path.Path> {
  return Effect.map(Path.Path, (path) => path.join(folder, DATABASE));
}

export { boardInstall, boardUninstall, dataFolder, databaseIn, installedBoard };
