import { Config, Effect, Layer, Option } from "effect";
import { ReleaseRegistry, RunningVersion } from "../../../releases/server.ts";
import type { TriggerCaller } from "../../../triggers/server.ts";
import { triggerCallerLive } from "../../../triggers/server.ts";

const NOTHING_PUBLISHED = "the dev board doesn't read the npm registry";

const published = Effect.orDie(Config.option(Config.String("COOKOUT_DEV_RELEASE_VERSION")));

function registryOf(version: Option.Option<string>): ReleaseRegistry["Service"] {
  return ReleaseRegistry.of({
    trackVersion: () => Effect.mapError(Effect.fromOption(version), () => NOTHING_PUBLISHED),
  });
}

const devReleaseRegistry: Layer.Layer<ReleaseRegistry> = Layer.effect(
  ReleaseRegistry,
  Effect.map(published, registryOf),
);

const running = Effect.orDie(Config.option(Config.String("COOKOUT_DEV_RUNNING_VERSION")));

const devRunningVersion: Layer.Layer<never> = Layer.effect(
  RunningVersion,
  Effect.map(running, Option.getOrElse(RunningVersion.defaultValue)),
);

const devCallsOut: Layer.Layer<ReleaseRegistry | TriggerCaller> = Layer.mergeAll(
  triggerCallerLive,
  devReleaseRegistry,
  devRunningVersion,
);

export { devCallsOut };
