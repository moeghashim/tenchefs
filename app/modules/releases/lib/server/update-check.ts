import { Array as Arr, Effect, Layer } from "effect";
import { ReleaseRegistry, RunningVersion } from "./registry.ts";
import { releaseTrack, updateCheck } from "../../../config/server.ts";
import type { Config } from "effect";
import type { Identity } from "../../../identities/index.ts";
import { OfflineAlerts } from "../../../inbox/server.ts";
import type { ReleaseTrack } from "../../../presence/index.ts";
import { Storage } from "../../../storage/server.ts";
import { isNewerVersion } from "../../index.ts";

const A_DAY = "1 day";

interface Checking {
  readonly track: ReleaseTrack;
  readonly running: string;
  readonly registry: ReleaseRegistry["Service"];
  readonly storage: Storage["Service"];
  readonly alerts: OfflineAlerts["Service"];
}

function isActiveAdmin(identity: Identity): boolean {
  return identity.kind === "human" && identity.admin && identity.deactivated !== true;
}

function checkedOnce({ alerts, registry, running, storage, track }: Checking): Effect.Effect<void> {
  return Effect.gen(function* checkReleaseTrack() {
    const version = yield* registry.trackVersion(track);
    if (!isNewerVersion({ candidate: version, current: running })) {
      return;
    }
    const identities = yield* storage.listIdentities();
    const admins = Arr.map(Arr.filter(identities, isActiveAdmin), ({ name }) => name);
    yield* alerts.raiseUpdate(admins, { running, track, version });
  }).pipe(Effect.ignore);
}

function checkedDaily(checking: Checking): Effect.Effect<never> {
  return Effect.forever(Effect.andThen(checkedOnce(checking), Effect.sleep(A_DAY)));
}

const updateCheckLayer: Layer.Layer<never, Config.ConfigError, Storage | OfflineAlerts | ReleaseRegistry> =
  Layer.effectDiscard(
    Effect.gen(function* startUpdateCheck() {
      const on = yield* updateCheck;
      if (!on) {
        return;
      }
      const checking: Checking = {
        alerts: yield* OfflineAlerts,
        registry: yield* ReleaseRegistry,
        running: yield* RunningVersion,
        storage: yield* Storage,
        track: yield* releaseTrack,
      };
      yield* Effect.forkScoped(checkedDaily(checking));
    }),
  );

export { updateCheckLayer };
