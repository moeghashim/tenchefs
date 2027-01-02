import { Context, Effect, Exit, FileSystem, Layer, Option, Path, Scope } from "effect";
import type { QueryPlan, ScheduledRun } from "../../../storage/server.ts";
import {
  Storage,
  StorageUnavailable,
  everyMigration,
  memoryAssetStore,
  memoryStorage,
  migrateShippedPostgres,
  postgresQueryPlans,
  postgresStorage,
  sqliteQueryPlans,
  sqliteStorage,
} from "../../../storage/server.ts";
import { fixtureOwnerName, identityFixture } from "./identities.ts";
import { freshPostgresDatabase, onPostgresDatabase } from "./postgres.ts";
import type { DatabaseStatements } from "./postgres.ts";
import { layer as nodeServices } from "@effect/platform-node/NodeServices";
import { testSecretsCipher } from "./secrets-key.ts";
import { tokenHash } from "../../../identities/index.ts";

interface StorageLayer {
  readonly adapter: "memory" | "sqlite" | "postgres";
  readonly layer: Layer.Layer<Storage, StorageUnavailable>;
  readonly emptyLayer: Layer.Layer<Storage, StorageUnavailable>;
}

interface OpenStore {
  readonly close: Effect.Effect<void>;
  readonly storage: Storage["Service"];
}

const SET_ASIDE = ["ALTER SCHEMA public RENAME TO set_aside", "CREATE SCHEMA public"];
const COPY_BACK = `DO $$
DECLARE
  copied record;
  numbered record;
BEGIN
  PERFORM set_config('session_replication_role', 'replica', true);
  FOR copied IN
    SELECT was.table_name AS name, string_agg(quote_ident(was.column_name), ', ') AS columns
    FROM information_schema.columns was
    JOIN information_schema.columns now USING (table_name, column_name)
    WHERE was.table_schema = 'set_aside' AND now.table_schema = 'public'
      AND now.is_generated = 'NEVER' AND was.table_name <> 'schema_version'
    GROUP BY was.table_name
  LOOP
    EXECUTE format('DELETE FROM public.%I', copied.name);
    EXECUTE format('INSERT INTO public.%1$I (%2$s) OVERRIDING SYSTEM VALUE SELECT %2$s FROM set_aside.%1$I',
      copied.name, copied.columns);
  END LOOP;
  FOR numbered IN
    SELECT table_name AS name, column_name AS id FROM information_schema.columns
    WHERE table_schema = 'public' AND is_identity = 'YES'
  LOOP
    EXECUTE format('SELECT setval(pg_get_serial_sequence(%L, %L), max(%I)) FROM public.%I',
      'public.' || quote_ident(numbered.name), numbered.id, numbered.id, numbered.name);
  END LOOP;
END $$`;
const DROP_SET_ASIDE = "DROP SCHEMA set_aside CASCADE";

const MEMORY_FOLDER = "/dev/shm";

const freshDatabasePath: Effect.Effect<string, never, FileSystem.FileSystem | Path.Path | Scope.Scope> = Effect.gen(
  function* makeDatabasePath() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const inMemory = yield* fs.exists(MEMORY_FOLDER);
    const directory = Option.getOrUndefined(Option.liftPredicate(MEMORY_FOLDER, () => inMemory));
    const folder = yield* fs.makeTempDirectoryScoped({ directory, prefix: "cookout-sqlite-" });
    return path.join(folder, "cookout.db");
  },
).pipe(Effect.orDie);

function testSqliteStorage(path: string): Layer.Layer<Storage, StorageUnavailable, FileSystem.FileSystem> {
  return sqliteStorage({ cipher: testSecretsCipher, path });
}

const freshSqliteStorage: Layer.Layer<Storage, StorageUnavailable> = Layer.unwrap(
  Effect.map(freshDatabasePath, testSqliteStorage),
).pipe(Layer.provide(nodeServices));

function withFixtureOwner<Failure>(
  layer: Layer.Layer<Storage, Failure>,
): Layer.Layer<Storage, Failure | StorageUnavailable> {
  return Layer.tap(layer, (context) =>
    Context.get(context, Storage).createIdentity(
      identityFixture(fixtureOwnerName, { kind: "human" }),
      tokenHash("fixture-owner-token-hash"),
    ),
  );
}

const freshPostgresStorage: Layer.Layer<Storage, StorageUnavailable> = Layer.unwrap(
  Effect.map(freshPostgresDatabase, (url) => postgresStorage({ cipher: testSecretsCipher, url })),
);

const postgresLayer: StorageLayer = {
  adapter: "postgres",
  emptyLayer: freshPostgresStorage,
  layer: withFixtureOwner(freshPostgresStorage),
};

const storageLayers: readonly StorageLayer[] = [
  { adapter: "memory", emptyLayer: memoryStorage, layer: withFixtureOwner(memoryStorage) },
  { adapter: "sqlite", emptyLayer: freshSqliteStorage, layer: withFixtureOwner(freshSqliteStorage) },
  postgresLayer,
];

const unusableStorage: Layer.Layer<Storage> = Layer.effect(
  Storage,
  Effect.map(Storage, (storage) => ({
    ...storage,
    checkHealth: (): Effect.Effect<never, StorageUnavailable> =>
      Effect.fail(StorageUnavailable.make({ message: "The test made this store unusable." })),
  })),
).pipe(Layer.provide(memoryStorage));

const pausedMidRunStorage: Layer.Layer<Storage> = Layer.effect(
  Storage,
  Effect.map(Storage, (storage) => ({
    ...storage,
    runScheduledMessage: (run: ScheduledRun): ReturnType<Storage["Service"]["runScheduledMessage"]> =>
      Effect.andThen(storage.pauseScheduledMessage(run.id, run.due), storage.runScheduledMessage(run)),
  })),
).pipe(Layer.provide(memoryStorage));

const EDITED_TEXT = "edited mid-run";

function editingText(storage: Storage["Service"], run: ScheduledRun): Effect.Effect<void> {
  return Effect.flatMap(Effect.flatMap(storage.findScheduledMessage(run.id), Effect.fromNullishOr), (schedule) =>
    Effect.when(
      Effect.asVoid(storage.editScheduledMessage(run.id, { ...schedule, text: EDITED_TEXT }, run.due)),
      Effect.succeed(schedule.text !== EDITED_TEXT),
    ),
  ).pipe(Effect.asVoid, Effect.orDie);
}

const editedMidRunStorage: Layer.Layer<Storage> = Layer.effect(
  Storage,
  Effect.map(Storage, (storage) => ({
    ...storage,
    runScheduledMessage: (run: ScheduledRun): ReturnType<Storage["Service"]["runScheduledMessage"]> =>
      Effect.andThen(editingText(storage, run), storage.runScheduledMessage(run)),
  })),
).pipe(Layer.provide(memoryStorage));

function deactivatingCreator(storage: Storage["Service"], run: ScheduledRun): Effect.Effect<void> {
  return Effect.flatMap(Effect.flatMap(storage.findScheduledMessage(run.id), Effect.fromNullishOr), ({ creator }) =>
    Effect.asVoid(storage.deactivateIdentity(creator)),
  ).pipe(Effect.orDie);
}

const deactivatedMidRunStorage: Layer.Layer<Storage> = Layer.effect(
  Storage,
  Effect.map(Storage, (storage) => ({
    ...storage,
    runScheduledMessage: (run: ScheduledRun): ReturnType<Storage["Service"]["runScheduledMessage"]> =>
      Effect.andThen(deactivatingCreator(storage, run), storage.runScheduledMessage(run)),
  })),
).pipe(Layer.provide(memoryStorage));

function freshSqliteQueryPlans<Failure>(
  work: (storage: Storage["Service"]) => Effect.Effect<unknown, Failure>,
): Effect.Effect<readonly QueryPlan[], Failure | StorageUnavailable, FileSystem.FileSystem | Path.Path> {
  return Effect.scoped(
    Effect.flatMap(freshDatabasePath, (path) => sqliteQueryPlans({ cipher: testSecretsCipher, path, work })),
  );
}

function freshPostgresQueryPlans<Failure>(
  work: (storage: Storage["Service"]) => Effect.Effect<unknown, Failure>,
): Effect.Effect<readonly QueryPlan[], Failure | StorageUnavailable> {
  return Effect.scoped(
    Effect.flatMap(freshPostgresDatabase, (url) => postgresQueryPlans({ cipher: testSecretsCipher, url, work })),
  );
}

function downgradePostgres({ statements, url }: DatabaseStatements): Effect.Effect<void, StorageUnavailable> {
  return Effect.gen(function* downgrade() {
    yield* onPostgresDatabase({ statements: SET_ASIDE, url });
    yield* migrateShippedPostgres(url);
    yield* onPostgresDatabase({ statements: [COPY_BACK, DROP_SET_ASIDE, ...statements], url });
  });
}

const newestSchemaVersions = Effect.map(everyMigration, ({ postgres, sqlite }) => ({
  postgres: postgres.length,
  sqlite: sqlite.length,
}));

function openStore<Failure, Needs>(
  layer: Layer.Layer<Storage, Failure, Needs>,
): Effect.Effect<OpenStore, Failure, Needs> {
  return Effect.gen(function* buildStore() {
    const scope = yield* Scope.make();
    const context = yield* Layer.buildWithScope(layer, scope);
    return { close: Scope.close(scope, Exit.void), storage: Context.get(context, Storage) };
  });
}

const memoryAssets = memoryAssetStore;

export {
  deactivatedMidRunStorage,
  downgradePostgres,
  editedMidRunStorage,
  freshDatabasePath,
  freshPostgresQueryPlans,
  freshSqliteQueryPlans,
  memoryAssets,
  newestSchemaVersions,
  openStore,
  pausedMidRunStorage,
  storageLayers,
  testSqliteStorage,
  unusableStorage,
};
