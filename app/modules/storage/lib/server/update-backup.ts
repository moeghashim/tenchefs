import { Clock, Effect, Function as Fn, Option, Schema } from "effect";
import type { Redacted } from "effect";
import type { StorageUnavailable } from "./errors.ts";
import { openPostgres } from "./adapters/postgres.ts";
import { openSqlite } from "./adapters/sqlite.ts";

const NO_VERSION = 0;

const VersionRow = Schema.Struct({ version: Schema.Int });

function backUpSqlite({
  from,
  to,
}: {
  readonly from: string;
  readonly to: string;
}): Effect.Effect<void, StorageUnavailable> {
  return Effect.scoped(Effect.flatMap(openSqlite({ path: from }), (db) => db.run("VACUUM INTO ?", to)));
}

function postgresSchemaVersion({
  url,
}: {
  readonly url: Redacted.Redacted;
}): Effect.Effect<number, StorageUnavailable> {
  return Effect.scoped(
    Effect.gen(function* readSchemaVersion() {
      const db = yield* openPostgres(url);
      const row = yield* db.get("SELECT version FROM schema_version");
      return Option.match(Schema.decodeUnknownOption(VersionRow)(row), {
        onNone: Fn.constant(NO_VERSION),
        onSome: ({ version }) => version,
      });
    }),
  ).pipe(Effect.provideService(Clock.Clock, Clock.Clock.defaultValue()));
}

export { backUpSqlite, postgresSchemaVersion };
