import type { FileSystem, Path } from "effect";
import { checkedBeside, installedByNpm, switchedTo } from "./npm-install.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { ChildProcessSpawner } from "effect/process";
import { Effect } from "effect";
import { PACKAGE } from "./release-registry.ts";
import type { ReleaseTrack } from "./release-registry.ts";
import { drainingRestart } from "./runner-stop.ts";
import packageJson from "../../../../../package.json" with { type: "json" };

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

const RUNNER_DEADLINE = "15 minutes";

type Restarted = Effect.Success<ReturnType<typeof drainingRestart>>;

interface Updated extends Partial<Restarted> {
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
    const restarted = yield* drainingRestart(RUNNER_DEADLINE);
    return { ...restarted, from: packageJson.version, track, updated: true, version } satisfies Updated;
  });
}

export { type Needs, type Updated, installed };
