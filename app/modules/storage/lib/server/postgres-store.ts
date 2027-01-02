import { Effect, identity } from "effect";
import type { Redacted, Scope } from "effect";
import type { FullStorage } from "./memory-store.ts";
import type { PostgresDatabase } from "./adapters/postgres.ts";
import type { SecretsCipher } from "../../../secrets/server.ts";
import type { StorageUnavailable } from "./errors.ts";
import { everyMigration } from "./migration-list.ts";
import { migrateInOrder } from "./postgres-schema-version.ts";
import { openPostgres } from "./adapters/postgres.ts";
import { postgresMigrations } from "./postgres-migrations.ts";
import { sqlStorage } from "./sql-storage.ts";
import { sqlStore } from "./sql-store.ts";

interface PostgresOpening {
  readonly url: Redacted.Redacted;
  readonly cipher: SecretsCipher;
  readonly watch?: (db: PostgresDatabase) => PostgresDatabase;
}

function openPostgresStore({
  cipher,
  url,
  watch = identity,
}: PostgresOpening): Effect.Effect<FullStorage, StorageUnavailable, Scope.Scope> {
  return Effect.gen(function* openStore() {
    const opened = yield* openPostgres(url);
    const { postgres: migrations } = yield* everyMigration;
    yield* migrateInOrder({ db: opened, migrations });
    const db = watch(opened);
    return yield* sqlStore({ db, storage: sqlStorage({ cipher, db }) });
  });
}

function migrateShippedPostgres(url: Redacted.Redacted): Effect.Effect<void, StorageUnavailable> {
  return Effect.scoped(
    Effect.flatMap(openPostgres(url), (db) => migrateInOrder({ db, migrations: postgresMigrations })),
  );
}

export { migrateShippedPostgres, openPostgresStore };
