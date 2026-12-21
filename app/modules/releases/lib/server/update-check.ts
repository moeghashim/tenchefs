import { Array as Arr, Effect, Layer, Option } from "effect";
import { releaseTrack, updateCheck } from "../../../config/server.ts";
import { BoardUpdates } from "./board-updates.ts";
import type { Config } from "effect";
import type { Identity } from "../../../identities/index.ts";
import { OfflineAlerts } from "../../../inbox/server.ts";
import { ReleaseRegistry } from "./registry.ts";
import type { ReleaseTrack } from "../../../presence/index.ts";
import { RunningVersion } from "../../../http/server.ts";
import { Storage } from "../../../storage/server.ts";
import type { StorageUnavailable } from "../../../storage/server.ts";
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

function adminsOf(storage: Storage["Service"]): Effect.Effect<readonly Identity["name"][], StorageUnavailable> {
  return Effect.map(storage.listIdentities(), (identities) =>
    Arr.map(Arr.filter(identities, isActiveAdmin), ({ name }) => name),
  );
}

function checkedOnce({ alerts, registry, running, storage, track }: Checking): Effect.Effect<void> {
  return Effect.gen(function* checkReleaseTrack() {
    const version = yield* registry.trackVersion(track);
    if (!isNewerVersion({ candidate: version, current: running })) {
      return;
    }
    const admins = yield* adminsOf(storage);
    yield* alerts.raiseUpdate(admins, { running, track, version });
  }).pipe(Effect.ignore);
}

function settledUpdates({ alerts, running, storage, track }: Omit<Checking, "registry">): Effect.Effect<void> {
  return Effect.gen(function* settleUpdates() {
    const updates = yield* BoardUpdates;
    const admins = yield* adminsOf(storage);
    const failure = yield* updates.takeFailure;
    yield* Effect.forEach(
      Option.toArray(failure),
      ({ failed, version }) => alerts.raiseUpdate(admins, { failed, running, track, version }),
      { concurrency: 1, discard: true },
    );
    yield* alerts.clearUpdates(admins, (version) => !isNewerVersion({ candidate: version, current: running }));
  }).pipe(Effect.ignore);
}

function checkedDaily(checking: Checking): Effect.Effect<never> {
  return Effect.forever(Effect.andThen(checkedOnce(checking), Effect.sleep(A_DAY)));
}

const updateCheckLayer: Layer.Layer<never, Config.ConfigError, Storage | OfflineAlerts | ReleaseRegistry> =
  Layer.effectDiscard(
    Effect.gen(function* startUpdateCheck() {
      const checking: Checking = {
        alerts: yield* OfflineAlerts,
        registry: yield* ReleaseRegistry,
        running: yield* RunningVersion,
        storage: yield* Storage,
        track: yield* releaseTrack,
      };
      yield* settledUpdates(checking);
      const on = yield* updateCheck;
      if (!on) {
        return;
      }
      yield* Effect.forkScoped(checkedDaily(checking));
    }),
  );

export { updateCheckLayer };
