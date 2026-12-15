import { Command, Flag } from "effect/cli";
import { Effect, Option } from "effect";
import type { FileSystem, Path } from "effect";
import { PACKAGE, newestVersion } from "./release-registry.ts";
import { TRACKS, saveTrack, savedTrack } from "./config-files.ts";
import { answered, stillJson } from "./output.ts";
import { checkedBeside, installedByNpm, switchedTo } from "./npm-install.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { ChildProcessSpawner } from "effect/process";
import type { ReleaseTrack } from "./release-registry.ts";
import { isNewer } from "./release-version.ts";
import packageJson from "../../../../../package.json" with { type: "json" };

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

interface Updated {
  readonly from?: string;
  readonly track: ReleaseTrack;
  readonly updated: boolean;
  readonly version: string;
}

function notAnNpmInstall(version: string): CallFailure {
  return {
    code: "not_an_npm_install",
    message:
      "This cookout wasn't installed with npm i -g, so cookout update leaves it alone. Update it the way you " +
      `installed it, or install it with npm: npm i -g ${PACKAGE}@${version}`,
  };
}

function installed({
  track,
  version,
}: {
  readonly track: ReleaseTrack;
  readonly version: string;
}): Effect.Effect<Updated, CallFailure, Needs> {
  return Effect.gen(function* installNewest() {
    const byNpm = yield* installedByNpm;
    if (!byNpm) {
      return yield* Effect.fail(notAnNpmInstall(version));
    }
    yield* checkedBeside(version);
    yield* switchedTo(version);
    return { from: packageJson.version, track, updated: true, version } satisfies Updated;
  });
}

function update(given: Option.Option<ReleaseTrack>): Effect.Effect<Updated, CallFailure, Needs> {
  return Effect.gen(function* updateCli() {
    const track = yield* Option.match(given, { onNone: () => savedTrack, onSome: saveTrack });
    const version = yield* newestVersion(track);
    if (!isNewer({ current: packageJson.version, newest: version })) {
      return { track, updated: false, version: packageJson.version } satisfies Updated;
    }
    return yield* installed({ track, version });
  });
}

export const updateCommand = Command.make(
  "update",
  {
    track: Flag.Literals("track", TRACKS).pipe(
      Flag.optional,
      Flag.withDescription("Follow this Release track from now on, kept in the config folder: latest or next."),
    ),
  },
  ({ track }) => answered({ effect: update(track), text: stillJson }),
).pipe(
  Command.withDescription(
    "Update the CLI to the newest version of its Release track (latest unless set with --track): install it " +
      "beside this one, check that its cookout --version runs, then switch the npm i -g install to it. For a " +
      "cookout installed some other way it changes nothing and prints the command to run.",
  ),
);
