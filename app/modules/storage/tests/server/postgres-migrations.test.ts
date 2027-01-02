import { Array as Arr, Effect, FileSystem, Path, Predicate, String as Str } from "effect";
import {
  emptyPostgresDatabase,
  onPostgresDatabase,
  openStore,
  postgresRows,
  testSecretsCipher,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { NodeServices } from "@effect/platform-node";
import { postgresStorage } from "../../server.ts";

const SHIPPED = new URL("fixtures/postgres-shipped-migrations.txt", import.meta.url);
const RECORD_SCHEMA_CHANGES = [
  "CREATE SCHEMA recorded",
  `CREATE TABLE recorded.changes (
     position integer GENERATED ALWAYS AS IDENTITY,
     schema_version integer NOT NULL,
     command text NOT NULL,
     statement text NOT NULL
   )`,
  `CREATE FUNCTION recorded.record_change() RETURNS event_trigger LANGUAGE plpgsql AS $$
   DECLARE
     current_version integer := 0;
   BEGIN
     IF to_regclass('public.schema_version') IS NOT NULL THEN
       SELECT coalesce(max(version), 0) INTO current_version FROM public.schema_version;
     END IF;
     INSERT INTO recorded.changes (schema_version, command, statement)
     VALUES (current_version + 1, tg_tag, current_query());
   END $$`,
  "CREATE EVENT TRIGGER record_changes ON ddl_command_start EXECUTE FUNCTION recorded.record_change()",
];
const RECORDED = `SELECT concat_ws(' ', schema_version, command, md5(statement)) AS line FROM recorded.changes
  WHERE statement NOT LIKE 'CREATE TABLE IF NOT EXISTS schema_version%' ORDER BY position`;

function lineOf(row: unknown): string {
  if (Predicate.hasProperty(row, "line") && Predicate.isString(row.line)) {
    return row.line;
  }
  return expect.unreachable("A recorded change has no line.");
}

const shippedLines = Effect.gen(function* readShipped() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const text = yield* Effect.flatMap(path.fromFileUrl(SHIPPED), (file) => fs.readFileString(file));
  return Arr.filter(Str.split("\n")(text), Str.isNonEmpty);
});

it.effect("an empty Postgres database takes the shipped migrations first, each with the SQL it shipped with", () =>
  Effect.scoped(
    Effect.gen(function* takeShipped() {
      const url = yield* emptyPostgresDatabase;
      yield* onPostgresDatabase({ statements: RECORD_SCHEMA_CHANGES, url });
      const { close } = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
      yield* close;
      const shipped = yield* shippedLines;
      const ran = yield* Effect.map(postgresRows({ statement: RECORDED, url }), Arr.map(lineOf));

      expect(Arr.take(ran, shipped.length)).toStrictEqual(shipped);
    }),
  ).pipe(Effect.provide(NodeServices.layer)),
);
