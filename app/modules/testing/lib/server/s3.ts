import type { AssetStore, S3Bucket } from "../../../storage/server.ts";
import { Effect, Function as Fn, Layer, Option, Predicate, Redacted, String as Str } from "effect";
import { Secrets, secretsLive } from "../../../secrets/server.ts";
import { StorageUnavailable, diskAssetStore, memoryAssetStore, s3AssetStore } from "../../../storage/server.ts";
import { AwsClient } from "aws4fetch";
import { freshDatabasePath } from "./storage.ts";
import { inject } from "vitest";
import { layer as nodeServices } from "@effect/platform-node/NodeServices";

interface AssetStoreLayer {
  readonly adapter: "memory" | "disk" | "s3";
  readonly layer: Layer.Layer<AssetStore, StorageUnavailable>;
}

const containerEndpoint: Effect.Effect<string, StorageUnavailable> = Effect.suspend(() => {
  const { endpoint, reason } = inject("s3");
  const unavailable = StorageUnavailable.make({ message: reason });
  return Option.liftPredicate(endpoint, Str.isNonEmpty).pipe(
    Effect.fromOption,
    Effect.mapError(Fn.constant(unavailable)),
  );
});

const freshBucketName: Effect.Effect<string, never, Secrets> = Effect.flatMap(Secrets, (secrets) =>
  Effect.map(secrets.newAttachmentId, (id) => `cookout-test-${id}`),
);

const CREATED = 200;

function notCreated(why: string): StorageUnavailable {
  return StorageUnavailable.make({ message: `The S3 container could not create a test's bucket: ${why}` });
}

function createS3Bucket({
  accessKey,
  bucket,
  endpoint,
  region,
  secret,
}: S3Bucket): Effect.Effect<void, StorageUnavailable> {
  const secretAccessKey = Redacted.value(secret);
  const client = new AwsClient({ accessKeyId: accessKey, region, retries: 0, secretAccessKey, service: "s3" });
  return Effect.tryPromise({
    catch: (error) => notCreated(String(error)),
    try: () => client.fetch(`${endpoint}/${bucket}`, { method: "PUT" }),
  }).pipe(
    Effect.map(({ status }) => status),
    Effect.filterOrFail(
      (status) => status === CREATED,
      (status) => notCreated(`it answered ${String(status)}`),
    ),
    Effect.asVoid,
  );
}

const freshS3Bucket: Effect.Effect<S3Bucket, StorageUnavailable, Secrets> = Effect.gen(function* makeBucket() {
  const endpoint = yield* containerEndpoint;
  const bucket = yield* freshBucketName;
  const { accessKey, region, secret } = inject("s3");
  const settings = { accessKey, bucket, endpoint, region, secret: Redacted.make(secret) };
  yield* createS3Bucket(settings);
  return settings;
});

function s3ServeSettings(bucket: S3Bucket): Readonly<Record<string, string>> {
  return {
    COOKOUT_ASSET_STORE: "s3",
    COOKOUT_S3_ACCESS_KEY_ID: bucket.accessKey,
    COOKOUT_S3_BUCKET: bucket.bucket,
    COOKOUT_S3_ENDPOINT: bucket.endpoint,
    COOKOUT_S3_REGION: bucket.region,
    COOKOUT_S3_SECRET_ACCESS_KEY: Redacted.value(bucket.secret),
  };
}

const freshDiskAssets: Layer.Layer<AssetStore, StorageUnavailable> = Layer.unwrap(
  Effect.map(freshDatabasePath, (path) => diskAssetStore(`${path}-assets`)),
).pipe(Layer.provide(nodeServices));

const freshS3Assets: Layer.Layer<AssetStore, StorageUnavailable> = Layer.unwrap(
  Effect.map(freshS3Bucket, s3AssetStore),
).pipe(Layer.provide(secretsLive));

function s3Layers(): readonly AssetStoreLayer[] {
  if (Predicate.isUndefined(inject("s3"))) {
    return [];
  }
  return [{ adapter: "s3", layer: freshS3Assets }];
}

const assetStoreLayers: readonly AssetStoreLayer[] = [
  { adapter: "memory", layer: memoryAssetStore },
  { adapter: "disk", layer: freshDiskAssets },
  ...s3Layers(),
];

export { assetStoreLayers, createS3Bucket, freshS3Bucket, s3ServeSettings };
