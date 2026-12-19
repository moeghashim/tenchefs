import { Array as Arr, Effect, FileSystem, Option, Path, String as Str } from "effect";
import { commandFailed, finished } from "./service-steps.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ChildProcessSpawner } from "effect/process";
import { RunnerHost as Host } from "./host.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

const NPM_PREFIX = ["npm", "prefix", "-g"] as const;
const EXIT_SUCCESS = 0;
const ROOT = 0;
const OWNER_WRITE = 0o200;
const OTHERS_WRITE = 0o002;
const BIT = 2;
const SET = 1;

function npmFolderUnwritable(folder: string): CallFailure {
  return {
    code: "npm_folder_unwritable",
    message:
      `npm installs global packages into ${folder}, which your user can't write, so updating the board would ` +
      "need sudo. Give npm a folder of your own: run `npm config set prefix ~/.npm-global`, add ~/.npm-global/bin " +
      "to your PATH, run `npm i -g @ai-hero/cookout` again, then run cookout board install again.",
  };
}

function hasBit(mode: number, bit: number): boolean {
  return Math.floor(mode / bit) % BIT === SET;
}

function writableBy(uid: number, info: FileSystem.File.Info): boolean {
  const owns = Option.contains(info.uid, uid) && hasBit(info.mode, OWNER_WRITE);
  return uid === ROOT || owns || hasBit(info.mode, OTHERS_WRITE);
}

const npmPrefix: Effect.Effect<string, CallFailure, ChildProcessSpawner.ChildProcessSpawner> = Effect.flatMap(
  finished(NPM_PREFIX),
  ({ exitCode, stderr, stdout }) => {
    if (exitCode === EXIT_SUCCESS) {
      return Effect.succeed(Str.trim(stdout));
    }
    return Effect.fail(
      commandFailed({ command: Arr.join(NPM_PREFIX, " "), detail: `exit code ${String(exitCode)}: ${stderr}` }),
    );
  },
);

function globalFolder(prefix: string): Effect.Effect<string, never, Path.Path> {
  return Effect.map(Path.Path, (path) => path.join(prefix, "lib", "node_modules"));
}

const npmFolderWritable: Effect.Effect<void, CallFailure, Needs> = Effect.gen(function* checkNpmFolder() {
  const fs = yield* FileSystem.FileSystem;
  const host = yield* Host;
  const folder = yield* Effect.flatMap(npmPrefix, globalFolder);
  const info = yield* Effect.option(fs.stat(folder));
  const writable = Option.exists(info, (found) => writableBy(host.uid, found));
  if (!writable) {
    return yield* Effect.fail(npmFolderUnwritable(folder));
  }
  return yield* Effect.void;
});

export { npmFolderWritable, npmPrefix };
