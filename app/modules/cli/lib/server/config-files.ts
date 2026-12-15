import { Array as Arr, Effect, FileSystem, Option, Path, String as Str } from "effect";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { ReleaseTrack } from "./release-registry.ts";
import { configFolder } from "./logins.ts";

type Needs = FileSystem.FileSystem | Path.Path;

const TRACK_FILE = "release-track";
const PRIVATE_FOLDER = 0o700;
const TRACKS = ["latest", "next"] as const;

const noConfigFolder: CallFailure = {
  code: "config_folder_missing",
  message: "Set HOME or XDG_CONFIG_HOME so cookout has a config folder to keep this in.",
};

function cliError(failed: { readonly message: string }): CallFailure {
  return { code: "cli_error", message: failed.message };
}

function readConfigFile(name: string): Effect.Effect<Option.Option<string>, never, Needs> {
  return Effect.gen(function* readInConfigFolder() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* configFolder;
    if (Option.isNone(folder)) {
      return Option.none();
    }
    const text = yield* Effect.option(fs.readFileString(path.join(folder.value, name)));
    return Option.map(text, Str.trim);
  });
}

function writeConfigFile({
  name,
  text,
}: {
  readonly name: string;
  readonly text: string;
}): Effect.Effect<void, CallFailure, Needs> {
  return Effect.gen(function* writeInConfigFolder() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* Effect.flatMap(configFolder, (found) =>
      Effect.mapError(Effect.fromOption(found), () => noConfigFolder),
    );
    yield* Effect.mapError(fs.makeDirectory(folder, { mode: PRIVATE_FOLDER, recursive: true }), cliError);
    return yield* Effect.mapError(fs.writeFileString(path.join(folder, name), `${text}\n`), cliError);
  });
}

const savedTrack: Effect.Effect<ReleaseTrack, never, Needs> = Effect.map(readConfigFile(TRACK_FILE), (text) =>
  Option.getOrElse(
    Arr.findFirst(TRACKS, (track) => Option.contains(text, track)),
    () => "latest" as const,
  ),
);

function saveTrack(track: ReleaseTrack): Effect.Effect<ReleaseTrack, CallFailure, Needs> {
  return Effect.as(writeConfigFile({ name: TRACK_FILE, text: track }), track);
}

export { TRACKS, cliError, readConfigFile, saveTrack, savedTrack, writeConfigFile };
