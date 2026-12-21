import { Array as Arr, Effect, FileSystem, Option, Path, Redacted, Schedule, Schema, String as Str } from "effect";
import { backUpSqlite, postgresSchemaVersion } from "../../../storage/server.ts";
import { databaseUrl, releaseTrack } from "../../../config/server.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { FailedUpdate } from "../../../releases/server.ts";
import { createCookoutClient } from "../../../sdk/index.ts";
import { newestVersion } from "./release-registry.ts";
import { updateFailures } from "../../../presence/index.ts";

type Database =
  | { readonly kind: "sqlite"; readonly file: string; readonly backup: string }
  | { readonly kind: "postgres"; readonly url: Redacted.Redacted };

type Kept =
  | { readonly kind: "sqlite"; readonly backup: string }
  | { readonly kind: "postgres"; readonly schema: number };

interface Answering {
  readonly url: string;
  readonly version: string;
}

interface Migrating {
  readonly database: Database;
  readonly before: Kept;
}

interface Leaving {
  readonly folder: string;
  readonly failure: FailedUpdate;
}

const NOTHING = {};
const BACKUP = ".backup";
const WAL = "-wal";
const SHARED_MEMORY = "-shm";
const FAILURE_FILE = "update-failed";
const VERSION_LINE = 0;
const FAILED_LINE = 1;
const PRIVATE_FILE = 0o600;
const PRIVATE_FOLDER = 0o700;
const WAIT = "60 seconds";
const POLL = Schedule.spaced("1 second");

const isUpdateFailure = Schema.is(Schema.Literals(updateFailures));

function notStarted(cause: { readonly message: string }): CallFailure {
  return { code: "update_not_started", message: `The update didn't start: ${cause.message}` };
}

function targetOf(given: Option.Option<string>): Effect.Effect<string, CallFailure> {
  return Option.match(given, {
    onNone: () => Effect.flatMap(Effect.orDie(releaseTrack), newestVersion),
    onSome: Effect.succeed,
  });
}

function databaseAt(file: string): Effect.Effect<Database> {
  return Effect.map(Effect.orDie(databaseUrl), (url): Database => {
    if (Str.isNonEmpty(Redacted.value(url))) {
      return { kind: "postgres", url };
    }
    return { backup: `${file}${BACKUP}`, file, kind: "sqlite" };
  });
}

function healthVersion(url: string): Effect.Effect<Option.Option<string>> {
  const health = Effect.tryPromise({
    catch: () => "no answer",
    try: () => createCookoutClient({ env: NOTHING, url }).health(),
  });
  return Effect.option(Effect.map(health, ({ version }) => version));
}

function answersWith({ url, version }: Answering): Effect.Effect<boolean> {
  const answered = Effect.flatMap(healthVersion(url), (found) => {
    if (Option.contains(found, version)) {
      return Effect.void;
    }
    return Effect.fail("not yet");
  });
  return Effect.retry(answered, POLL).pipe(
    Effect.timeout(WAIT),
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );
}

function kept(database: Database): Effect.Effect<Kept, CallFailure, FileSystem.FileSystem> {
  return Effect.gen(function* keepDatabase() {
    if (database.kind === "postgres") {
      const schema = yield* Effect.mapError(postgresSchemaVersion({ url: database.url }), notStarted);
      return { kind: "postgres", schema };
    }
    const fs = yield* FileSystem.FileSystem;
    yield* Effect.orDie(fs.remove(database.backup, { force: true }));
    yield* Effect.mapError(backUpSqlite({ from: database.file, to: database.backup }), notStarted);
    yield* Effect.orDie(fs.chmod(database.backup, PRIVATE_FILE));
    return { backup: database.backup, kind: "sqlite" };
  });
}

function migrated({ before, database }: Migrating): Effect.Effect<boolean> {
  if (database.kind === "sqlite" || before.kind === "sqlite") {
    return Effect.succeed(false);
  }
  return Effect.map(Effect.option(postgresSchemaVersion({ url: database.url })), (after) =>
    Option.exists(after, (schema) => schema !== before.schema),
  );
}

function restored(database: Database): Effect.Effect<void, never, FileSystem.FileSystem> {
  return Effect.gen(function* restoreBackup() {
    if (database.kind === "postgres") {
      return;
    }
    const fs = yield* FileSystem.FileSystem;
    const stale = [`${database.file}${WAL}`, `${database.file}${SHARED_MEMORY}`];
    yield* Effect.orDie(Effect.forEach(stale, (file) => fs.remove(file, { force: true }), { concurrency: 1 }));
    yield* Effect.orDie(fs.copyFile(database.backup, database.file));
    yield* Effect.orDie(fs.chmod(database.file, PRIVATE_FILE));
  });
}

function failureFile(folder: string): Effect.Effect<string, never, Path.Path> {
  return Effect.map(Path.Path, (path) => path.join(folder, FAILURE_FILE));
}

function leftFailure({ failure, folder }: Leaving): Effect.Effect<void, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* leaveFailure() {
    const fs = yield* FileSystem.FileSystem;
    const file = yield* failureFile(folder);
    const text = `${failure.version}\n${failure.failed}\n`;
    yield* Effect.orDie(fs.makeDirectory(folder, { mode: PRIVATE_FOLDER, recursive: true }));
    yield* Effect.orDie(fs.writeFileString(file, text, { mode: PRIVATE_FILE }));
  });
}

function forgotFailure(folder: string): Effect.Effect<void, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* forgetFailure() {
    const fs = yield* FileSystem.FileSystem;
    const file = yield* failureFile(folder);
    yield* Effect.orDie(fs.remove(file, { force: true }));
  });
}

function failureIn(text: string): Option.Option<FailedUpdate> {
  const lines = Arr.map(Str.split("\n")(text), Str.trim);
  return Option.all({
    failed: Option.filter(Arr.get(lines, FAILED_LINE), isUpdateFailure),
    version: Option.filter(Arr.get(lines, VERSION_LINE), Str.isNonEmpty),
  });
}

function takenFailure(
  folder: string,
): Effect.Effect<Option.Option<FailedUpdate>, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* takeFailure() {
    const fs = yield* FileSystem.FileSystem;
    const file = yield* failureFile(folder);
    const text = yield* Effect.option(fs.readFileString(file));
    yield* forgotFailure(folder);
    return Option.flatMap(text, failureIn);
  });
}

export {
  type Database,
  type Kept,
  answersWith,
  databaseAt,
  forgotFailure,
  healthVersion,
  kept,
  leftFailure,
  migrated,
  restored,
  takenFailure,
  targetOf,
};
