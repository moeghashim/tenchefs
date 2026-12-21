import { Array as Arr, Effect, String as Str } from "effect";
import type { Storage, StorageUnavailable, StoredInboxAlert, StoredUpdate, StoredUpdateAlert } from "../../server.ts";
import { expect, it } from "@effect/vitest";
import {
  identityFixture as identity,
  isoTime,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import type { IsoTime } from "../../../time/index.ts";
import type { OfflineAlertId } from "../../../presence/index.ts";
import { isOfflineAlertId } from "../../../presence/index.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const ONE_AT_A_TIME = { concurrency: 1, discard: true } as const;
const ONE = 1;

function alertId(value: number): OfflineAlertId {
  if (isOfflineAlertId(value)) {
    return value;
  }
  throw new Error(`Not an alert ID: ${String(value)}`);
}

const FIRST = alertId(ONE);

const newer: StoredUpdate = { running: "0.23.5", track: "latest", version: "0.24.0" };
const newest: StoredUpdate = { running: "0.23.5", track: "latest", version: "0.25.0" };
const rolledBack: StoredUpdate = { ...newer, failed: "rolled back" };
const migrated: StoredUpdate = { ...newer, failed: "migrated", running: newer.version };
const raisedAt = isoTime("2026-01-01T10:42:00.000Z");
const nextDay = isoTime("2026-01-02T10:42:00.000Z");

function boardOf(storage: Storage["Service"]): Effect.Effect<void, StorageUnavailable> {
  return Effect.forEach(
    [
      [identity("matt", { admin: true, kind: "human" }), "m"],
      [identity("grace", { admin: true, kind: "human" }), "g"],
      [identity("triage", { owner: "matt" }), "t"],
    ] as const,
    ([each, letter]) => storage.createIdentity(each, tokenHash(Str.repeat(HASH_LENGTH)(letter))),
    ONE_AT_A_TIME,
  );
}

interface Raising {
  readonly owner: string;
  readonly update: StoredUpdate;
  readonly at?: IsoTime;
}

function raisedOn(
  storage: Storage["Service"],
): (raising: Raising) => ReturnType<Storage["Service"]["raiseUpdateAlert"]> {
  return ({ at = raisedAt, owner, update }) => storage.raiseUpdateAlert({ owner: nameOf(owner), raisedAt: at, update });
}

function versionIn(alert: StoredInboxAlert): readonly string[] {
  if ("update" in alert) {
    return [alert.update.version];
  }
  return [];
}

function versionsOf(alerts: readonly StoredInboxAlert[]): readonly string[] {
  return Arr.flatMap(alerts, versionIn);
}

function idsOf(alerts: readonly StoredUpdateAlert[]): readonly OfflineAlertId[] {
  return Arr.map(alerts, ({ id }) => id);
}

it.effect.each(storageLayers)(
  "storage contract ($adapter): an update alert keeps its versions and track, for its admin only",
  ({ layer }) =>
    Effect.gen(function* updateAlertKept() {
      const { storage } = yield* openStore(layer);
      yield* boardOf(storage);
      const first = yield* raisedOn(storage)({ owner: "matt", update: newer });
      const matt = yield* storage.listAlerts(nameOf("matt"));
      const grace = yield* storage.listAlerts(nameOf("grace"));
      const shown = { id: FIRST, raisedAt, read: false, update: newer };

      expect({ first, grace, matt }).toStrictEqual({
        first: { raised: shown, replaced: [] },
        grace: [],
        matt: [shown],
      });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a newer update alert replaces the earlier one, and the same version raises nothing",
  ({ layer }) =>
    Effect.gen(function* updateAlertReplaced() {
      const { storage } = yield* openStore(layer);
      const raised = raisedOn(storage);
      yield* boardOf(storage);
      yield* raised({ owner: "matt", update: newer });
      const again = yield* raised({ at: nextDay, owner: "matt", update: newer });
      yield* raised({ owner: "grace", update: newer });
      const replacing = yield* raised({ at: nextDay, owner: "matt", update: newest });
      const matt = yield* storage.listAlerts(nameOf("matt"));
      const grace = yield* storage.listAlerts(nameOf("grace"));

      expect({
        again,
        grace: versionsOf(grace),
        matt: versionsOf(matt),
        replaced: idsOf(replacing.replaced),
      }).toStrictEqual({
        again: { raised: null, replaced: [] },
        grace: [newer.version],
        matt: [newest.version],
        replaced: [FIRST],
      });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): an update alert is marked read like any other alert",
  ({ layer }) =>
    Effect.gen(function* updateAlertRead() {
      const { storage } = yield* openStore(layer);
      yield* boardOf(storage);
      const onNext: StoredUpdate = { ...newer, track: "next" };
      yield* raisedOn(storage)({ owner: "matt", update: onNext });
      yield* storage.markAlertRead(nameOf("matt"), FIRST);
      const matt = yield* storage.listAlerts(nameOf("matt"));

      expect(matt).toStrictEqual([{ id: FIRST, raisedAt, read: true, update: onNext }]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a failed update's alert replaces the one for its version, and the check's raises nothing",
  ({ layer }) =>
    Effect.gen(function* failedUpdateAlert() {
      const { storage } = yield* openStore(layer);
      const raised = raisedOn(storage);
      yield* boardOf(storage);
      yield* raised({ owner: "matt", update: newer });
      const failing = yield* raised({ at: nextDay, owner: "matt", update: rolledBack });
      const checkedAgain = yield* raised({ at: nextDay, owner: "matt", update: newer });
      yield* raised({ owner: "grace", update: migrated });
      const matt = yield* storage.listAlerts(nameOf("matt"));
      const grace = yield* storage.listAlerts(nameOf("grace"));

      expect({ checkedAgain, grace, matt, replaced: idsOf(failing.replaced) }).toStrictEqual({
        checkedAgain: { raised: null, replaced: [] },
        grace: [{ id: alertId(ONE + ONE + ONE), raisedAt, read: false, update: migrated }],
        matt: [{ id: alertId(ONE + ONE), raisedAt: nextDay, read: false, update: rolledBack }],
        replaced: [FIRST],
      });
    }),
);
