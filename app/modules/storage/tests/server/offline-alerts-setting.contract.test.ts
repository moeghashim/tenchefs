import { Effect, String as Str } from "effect";
import { expect, it } from "@effect/vitest";
import {
  identityFixture as identity,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const MATT = identity("matt", { kind: "human" });
const LAPTOP = identity("laptop");
const ALERTS_OFF = { ...LAPTOP, offlineAlerts: false } as const;

it.effect.each(storageLayers)(
  "storage contract ($adapter): an agent's offline alerts are on until turned off, kept off when listed, found by name or token, and on again",
  ({ layer }) =>
    Effect.gen(function* alertsKept() {
      const { storage } = yield* openStore(layer);
      yield* storage.createIdentity(LAPTOP, hashA);
      const before = yield* storage.findIdentityByName(LAPTOP.name);
      const off = yield* storage.setOfflineAlerts(LAPTOP.name, false);
      const seen = yield* Effect.all(
        [storage.findIdentityByName(LAPTOP.name), storage.listIdentities(), storage.findIdentityByTokenHash(hashA)],
        ONE_AT_A_TIME,
      );
      const on = yield* storage.setOfflineAlerts(LAPTOP.name, true);

      expect(before).toStrictEqual(LAPTOP);
      expect(off).toStrictEqual({ identity: ALERTS_OFF, status: "set" });
      expect(seen).toStrictEqual([ALERTS_OFF, [ALERTS_OFF, MATT], { identity: ALERTS_OFF, status: "active" }]);
      expect(on).toStrictEqual({ identity: LAPTOP, status: "set" });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a human has no offline alerts setting, and a missing identity isn't found",
  ({ layer }) =>
    Effect.gen(function* notAnAgent() {
      const { storage } = yield* openStore(layer);
      const human = yield* storage.setOfflineAlerts(MATT.name, false);
      const missing = yield* storage.setOfflineAlerts(nameOf("nobody"), false);
      const found = yield* storage.findIdentityByName(MATT.name);

      expect([human, missing, found]).toStrictEqual([{ status: "human" }, { status: "not_found" }, MATT]);
    }),
);
