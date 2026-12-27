import { AssetStore, Storage, memoryAssetStore, memoryStorage } from "../../../storage/server.ts";
import { Effect, Layer, Option } from "effect";
import {
  answer,
  appendTo,
  channelFixture,
  freshDatabasePath,
  linesLogged,
  newMessageFixture,
  startServe,
} from "../../../testing/server.ts";
import { avatarPng, testClient } from "../../../testing/index.ts";
import { expect, it } from "@effect/vitest";
import type { Attachment } from "../../../attachments/index.ts";
import { NodeServices } from "@effect/platform-node";
import type { Scope } from "effect";
import type { Secrets } from "../../../secrets/server.ts";
import { firstAdminName } from "../../../identities/index.ts";
import { isAttachmentId } from "../../../attachments/index.ts";
import { missingAssetsWarned } from "../../../asset-store/server.ts";
import { secretsLive } from "../../../secrets/server.ts";

const SIZE = 3;
const ONE_WARNING = 1;
const KEPT: Attachment = {
  contentType: "application/octet-stream",
  id: Option.getOrThrow(Option.liftPredicate("kept", isAttachmentId)),
  image: false,
  name: "kept.bin",
  size: SIZE,
};
const UNREACHABLE_S3 = {
  COOKOUT_ASSET_STORE: "s3",
  COOKOUT_S3_ACCESS_KEY_ID: "key",
  COOKOUT_S3_BUCKET: "bucket",
  COOKOUT_S3_ENDPOINT: "http://127.0.0.1:1",
  COOKOUT_S3_REGION: "auto",
  COOKOUT_S3_SECRET_ACCESS_KEY: "secret",
};

function postedAndStopped(
  database: string,
): Effect.Effect<string, never, NodeServices.NodeServices | Scope.Scope | Secrets> {
  return Effect.gen(function* postThenStop() {
    const { adminSession, stop, url } = yield* startServe({ database });
    const admin = testClient({ env: {}, token: adminSession, url });
    const attachments = [{ bytes: new Uint8Array(SIZE), name: "a.bin" }];
    yield* answer(() => admin.createChannel({ name: "grill" }));
    yield* answer(() => admin.createMessage({ attachments, channel: "grill", text: "a" }));
    yield* answer(() => admin.setAvatar(firstAdminName, avatarPng()));
    yield* stop;
    return adminSession;
  });
}

it.effect(
  "cookout board start on an empty asset store, its database still naming attachments, warns once with how many are missing, and serves",
  () =>
    Effect.gen(function* lostVolume() {
      const database = yield* freshDatabasePath;
      const adminSession = yield* postedAndStopped(database);
      const again = yield* startServe({ database, env: { COOKOUT_ASSETS_DIR: `${database}-empty` } });
      const warned = yield* again.untilPrinted("asset store");
      const served = yield* answer(testClient({ env: {}, token: adminSession, url: again.url }).listChannels);

      expect(warned).toHaveLength(ONE_WARNING);
      expect(String(warned)).toContain(
        "The asset store is missing attachments or avatars the database names: 2 in all. An admin can list them with: cookout asset-store check",
      );
      expect(served).toMatchObject({ channels: [{ name: "grill" }] });
    }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect("cookout board start with an asset store it can't list says it couldn't check it, and serves", () =>
  Effect.gen(function* unreachableStore() {
    const server = yield* startServe({ database: yield* freshDatabasePath, env: UNREACHABLE_S3 });
    const warned = yield* server.untilPrinted("asset store");
    const health = yield* answer(testClient({ env: {}, url: server.url }).health);

    expect(warned).toHaveLength(ONE_WARNING);
    expect(String(warned)).toContain("The asset store couldn't be checked for missing attachments and avatars:");
    expect(health.status).toBe("ok");
  }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect("the startup check logs nothing while the asset store holds every attachment the database names", () =>
  Effect.gen(function* nothingMissing() {
    const storage = yield* Storage;
    const assets = yield* AssetStore;
    yield* storage.createChannel(channelFixture("grill"));
    yield* appendTo(storage)({ ...newMessageFixture("grill", "a"), attachments: [KEPT] });
    const whileMissing = yield* linesLogged(missingAssetsWarned);
    yield* assets.put(KEPT.id, new Uint8Array(SIZE));
    const afterPut = yield* linesLogged(missingAssetsWarned);

    expect(String(whileMissing)).toContain("missing attachments or avatars the database names: 1 in all.");
    expect(afterPut).toStrictEqual([]);
  }).pipe(Effect.provide(Layer.merge(memoryStorage, memoryAssetStore))),
);
