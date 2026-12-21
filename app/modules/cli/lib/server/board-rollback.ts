import type { Database, Kept } from "./board-update-steps.ts";
import type { FileSystem, Path } from "effect";
import { answersWith, leftFailure, migrated, restored } from "./board-update-steps.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ChildProcessSpawner } from "effect/process";
import { Effect } from "effect";
import type { Service } from "./user-service.ts";
import { runSteps } from "./service-steps.ts";
import { switchedTo } from "./npm-install.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

interface Updating {
  readonly database: Database;
  readonly folder: string;
  readonly running: string;
  readonly service: Service;
  readonly url: string;
  readonly version: string;
}

function restarted(
  service: Service,
): Effect.Effect<readonly string[], CallFailure, ChildProcessSpawner.ChildProcessSpawner> {
  return runSteps({ name: "board", steps: service.control.restart });
}

function keptAfterMigration({ folder, version }: Updating): Effect.Effect<never, CallFailure, Needs> {
  return Effect.andThen(
    leftFailure({ failure: { failed: "migrated", version }, folder }),
    Effect.fail<CallFailure>({
      code: "update_kept_after_migration",
      message:
        `cookout ${version} didn't answer the health check within 60 s, after it had changed the Postgres ` +
        "database, so the board stays on it: restore the database from your own backup, then reinstall the version " +
        "you ran.",
    }),
  );
}

function rolledBack(updating: Updating): Effect.Effect<never, CallFailure, Needs> {
  const { database, folder, running, service, url, version } = updating;
  return Effect.gen(function* rollBack() {
    yield* Effect.ignore(runSteps({ name: "board", steps: service.control.stop }));
    yield* restored(database);
    yield* switchedTo(running);
    yield* leftFailure({ failure: { failed: "rolled back", version }, folder });
    yield* restarted(service);
    yield* answersWith({ url, version: running });
    return yield* Effect.fail<CallFailure>({
      code: "update_rolled_back",
      message:
        `cookout ${version} didn't answer the health check within 60 s, so the board went back to ${running} and ` +
        "its data from before the update.",
    });
  });
}

function failedUpdate({
  before,
  updating,
}: {
  readonly before: Kept;
  readonly updating: Updating;
}): Effect.Effect<never, CallFailure, Needs> {
  return Effect.flatMap(migrated({ before, database: updating.database }), (changed) => {
    if (changed) {
      return keptAfterMigration(updating);
    }
    return rolledBack(updating);
  });
}

export { type Updating, failedUpdate, restarted };
