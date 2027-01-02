import { Array as Arr, Effect } from "effect";
import type { Migration } from "./migration.ts";

interface MigrationFile {
  readonly migration: Migration;
}

const migrationFiles: readonly (() => Promise<MigrationFile>)[] = [
  () => import("./shipped-migrations.ts"),
  () => import("./migrations/search-folded-words.ts"),
];

function joined(files: readonly MigrationFile[]): Migration {
  return {
    postgres: Arr.flatMap(files, ({ migration }) => migration.postgres),
    sqlite: Arr.flatMap(files, ({ migration }) => migration.sqlite),
  };
}

export const everyMigration: Effect.Effect<Migration> = Effect.map(
  Effect.forEach(migrationFiles, (load) => Effect.promise(load), { concurrency: "unbounded" }),
  joined,
);
