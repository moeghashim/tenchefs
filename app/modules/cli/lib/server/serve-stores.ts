import { Array as Arr, Effect, Path, Record as Rec, Redacted, String as Str } from "effect";
import type {
  AssetStore,
  S3Bucket,
  Storage,
  StorageOpening,
  StorageSetting,
  StorageUnavailable,
} from "../../../storage/server.ts";
import type { Config, FileSystem, Layer } from "effect";
import {
  assetStoreKind,
  assetStoreRule,
  assetsDirectory,
  databaseUrl,
  frameAncestorsOf,
  frameAncestorsRule,
  frameAncestorsSetting,
  s3SettingNames,
  s3Settings,
  secretsKey,
  secretsKeyRule,
} from "../../../config/server.ts";
import {
  diskAssetStore,
  s3AssetStore,
  shownDatabase,
  storageSetting,
  withoutDatabaseSecret,
} from "../../../storage/server.ts";
import type { CallFailure } from "./adapters/call-failure.ts";
import type { CommandFailed } from "./output.ts";
import type { RunnerHost } from "./host.ts";
import type { SecretsCipher } from "../../../secrets/server.ts";
import { missingAssetsWarned } from "../../../asset-store/server.ts";
import { refused } from "./output.ts";
import { secretsCipher } from "../../../secrets/server.ts";

type ServeStorage = (opening: StorageOpening) => Layer.Layer<Storage, StorageUnavailable, FileSystem.FileSystem>;

interface ServedStorage {
  readonly database: string;
  readonly redact: (text: string) => string;
  readonly setting: StorageSetting;
}

type ChosenAssetStore = Layer.Layer<AssetStore, StorageUnavailable, FileSystem.FileSystem | Path.Path>;

const ONE = 1;

const invalidKind: CallFailure = { code: "asset_store_invalid", message: assetStoreRule };

const invalidEndpoint: CallFailure = {
  code: "s3_endpoint_invalid",
  message: `${s3SettingNames.endpoint} must be a URL, such as https://<account>.r2.cloudflarestorage.com.`,
};

function assetsBeside(database: string): Effect.Effect<string, Config.ConfigError, Path.Path> {
  return Effect.gen(function* assetsFolder() {
    const chosen = yield* assetsDirectory;
    const path = yield* Path.Path;
    if (chosen === "") {
      return path.join(path.dirname(database), "assets");
    }
    return chosen;
  });
}

function notSet(names: readonly string[]): string {
  if (names.length === ONE) {
    return "is not set";
  }
  return "are not set";
}

function missingSettings(names: readonly string[]): Effect.Effect<never, CommandFailed> {
  const missing: CallFailure = {
    code: "s3_settings_missing",
    message: `COOKOUT_ASSET_STORE is s3, but ${Arr.join(names, ", ")} ${notSet(names)}. Set each, or leave COOKOUT_ASSET_STORE unset to keep attachments on disk.`,
  };
  return refused(missing);
}

const s3Store: Effect.Effect<ChosenAssetStore, Config.ConfigError | CommandFailed> = Effect.gen(function* s3Bucket() {
  const settings = yield* s3Settings;
  const unset = Arr.filter(Rec.keys(s3SettingNames), (key) => Str.isEmpty(Redacted.value(settings[key])));
  if (Arr.isReadonlyArrayNonEmpty(unset)) {
    return yield* missingSettings(Arr.map(unset, (key) => s3SettingNames[key]));
  }
  const endpoint = Redacted.value(settings.endpoint);
  if (!URL.canParse(endpoint)) {
    return yield* refused(invalidEndpoint);
  }
  const bucket: S3Bucket = {
    accessKey: Redacted.value(settings.accessKeyId),
    bucket: Redacted.value(settings.bucket),
    endpoint,
    region: Redacted.value(settings.region),
    secret: settings.secretAccessKey,
  };
  return s3AssetStore(bucket);
});

function chosenAssetStore(
  database: string,
): Effect.Effect<ChosenAssetStore, Config.ConfigError | CommandFailed, Path.Path> {
  return Effect.gen(function* chooseAssetStore() {
    const kind = yield* assetStoreKind.pipe(Effect.catchTag("ConfigError", () => refused(invalidKind)));
    if (kind === "s3") {
      return yield* s3Store;
    }
    const folder = yield* assetsBeside(database);
    return diskAssetStore(folder);
  });
}

function servedStorage(path: string): Effect.Effect<ServedStorage, Config.ConfigError> {
  return Effect.map(databaseUrl, (url) => {
    const setting = storageSetting({ path, url });
    return { database: shownDatabase(setting), redact: withoutDatabaseSecret(setting), setting };
  });
}

const invalidSecretsKey: CallFailure = { code: "secrets_key_invalid", message: secretsKeyRule };

function refusedBadKey(): Effect.Effect<never, CommandFailed> {
  return refused(invalidSecretsKey);
}

const secretsCipherOrRefuse: Effect.Effect<SecretsCipher, CommandFailed> = Effect.flatMap(secretsKey, (key) =>
  Effect.fromOption(secretsCipher(key)),
).pipe(Effect.catchTags({ ConfigError: refusedBadKey, NoSuchElementError: refusedBadKey }));

const mismatchedKey: CallFailure = {
  code: "secrets_key_mismatch",
  message:
    "COOKOUT_SECRETS_KEY is not the key this board's trigger tokens and Webhook command secrets were encrypted with. Set it back to that key.",
};

const otherSecretsKey: Effect.Effect<never, CommandFailed> = refused(mismatchedKey);

const invalidFrameAncestors: CallFailure = { code: "frame_ancestors_invalid", message: frameAncestorsRule };

function refusedBadAncestors(): Effect.Effect<never, CommandFailed> {
  return refused(invalidFrameAncestors);
}

const frameAncestorsOrRefuse: Effect.Effect<readonly string[], CommandFailed> = Effect.flatMap(
  frameAncestorsSetting,
  (value) => Effect.fromOption(frameAncestorsOf(value)),
).pipe(Effect.catchTags({ ConfigError: refusedBadAncestors, NoSuchElementError: refusedBadAncestors }));

function assetStoreChecked({ redact }: ServedStorage): Effect.Effect<void, never, AssetStore | Storage> {
  return Effect.catchTag(missingAssetsWarned, "StorageUnavailable", ({ message }: { readonly message: string }) =>
    Effect.logWarning(`The asset store couldn't be checked for missing attachments and avatars: ${redact(message)}`),
  );
}

interface ServeLayers {
  readonly runnerHost?: RunnerHost;
  readonly storage: ServeStorage;
  readonly updateNotices?: boolean;
  readonly webFolder?: string;
}

export {
  assetStoreChecked,
  chosenAssetStore,
  frameAncestorsOrRefuse,
  otherSecretsKey,
  secretsCipherOrRefuse,
  servedStorage,
};
export { secretsSealed } from "../../../storage/server.ts";
export type { ServeLayers, ServedStorage };
