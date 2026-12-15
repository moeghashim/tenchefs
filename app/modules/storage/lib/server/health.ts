import { Effect } from "effect";
import type { MemoryState } from "./memory-state.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import type { StorageUnavailable } from "./errors.ts";

export type HealthSection = {
  readonly checkHealth: () => Effect.Effect<void, StorageUnavailable>;
  readonly database: "memory" | "sqlite" | "postgres";
};

export const sqlHealth = (db: SqlDatabase): HealthSection => ({
  checkHealth: () => Effect.asVoid(db.get("SELECT 1 AS ok")),
  database: db.dialect,
});

export const memoryHealth = (state: MemoryState): HealthSection => ({
  checkHealth: () => state.ensureOpen,
  database: "memory",
});
