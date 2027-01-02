import type { Migration } from "./migration.ts";
import { migrations } from "./migrations.ts";
import { postgresMigrations } from "./postgres-migrations.ts";

const migration: Migration = { postgres: postgresMigrations, sqlite: migrations };

export { migration };
