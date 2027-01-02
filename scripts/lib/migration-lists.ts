const MIGRATION_FILES = "app/modules/storage/lib/server/migration-list.ts";

const MIGRATION_LISTS: readonly string[] = [
  "app/modules/storage/lib/server/migrations.ts",
  "app/modules/storage/lib/server/postgres-migrations.ts",
];

const ONLY_SHIPPED = 'const migrationFiles = [() => import("./shipped-migrations.ts")];';

export { MIGRATION_FILES, MIGRATION_LISTS, ONLY_SHIPPED };
