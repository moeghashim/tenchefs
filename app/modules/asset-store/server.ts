/**
 * The asset store's check and usage on the backend (mattpocock/cookout#1304): the two admin routes, and the check the
 * server runs once as it starts. All of them only read: they list what the database names and what the asset store
 * holds, and compare the two. The database is read before and after the asset store is listed, so an attachment posted
 * meanwhile is never called missing.
 */
import type { AssetStore, Storage, StorageUnavailable } from "../storage/server.ts";
import { AssetStoreCheckResponseSchema, AssetStoreUsageResponseSchema } from "./lib/server/wire.ts";
import { assetStoreCheckPath, assetStoreUsagePath } from "./index.ts";
import { checked, missingCount, used } from "./lib/server/compare.ts";
import type { Caller } from "../identities/server.ts";
import { Effect } from "effect";
import { HttpServerResponse } from "effect/http";
import type { Route } from "../http/server.ts";
import { requireAdmin } from "../identities/server.ts";

type Needs = Caller | AssetStore | Storage;

const NONE = 0;

/** The asset store routes, for the server's route list. Only an admin may call them. */
export const assetStoreRoutes: readonly Route<Needs>[] = [
  {
    handle: () =>
      Effect.andThen(requireAdmin, checked).pipe(
        Effect.flatMap(HttpServerResponse.schemaJson(AssetStoreCheckResponseSchema)),
      ),
    method: "GET",
    path: assetStoreCheckPath,
  },
  {
    handle: () =>
      Effect.andThen(requireAdmin, used).pipe(
        Effect.flatMap(HttpServerResponse.schemaJson(AssetStoreUsageResponseSchema)),
      ),
    method: "GET",
    path: assetStoreUsagePath,
  },
];

/**
 * Logs one warning with how many attachments and avatars the database names that the asset store doesn't hold, and the
 * command that lists them. It logs nothing when none are missing.
 */
export const missingAssetsWarned: Effect.Effect<void, StorageUnavailable, AssetStore | Storage> = Effect.flatMap(
  missingCount,
  (count) =>
    Effect.when(
      Effect.logWarning(
        `The asset store is missing attachments or avatars the database names: ${String(count)} in all. An admin can list them with: cookout asset-store check`,
      ),
      Effect.succeed(count > NONE),
    ),
);

/** The response Schemas of the asset store routes, for the SDK's generated validators. */
export const assetStoreResponseSchemas = {
  AssetStoreCheckResponse: AssetStoreCheckResponseSchema,
  AssetStoreUsageResponse: AssetStoreUsageResponseSchema,
};

/** The channel routes' response Schemas, so one import gives a generator both. */
export { channelResponseSchemas } from "../channels/server.ts";

/** The language routes' response Schemas, for the same reason. */
export { languageResponseSchemas } from "../language/server.ts";
