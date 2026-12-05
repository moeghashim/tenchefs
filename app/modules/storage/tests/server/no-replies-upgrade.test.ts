import { Effect, FileSystem, Path } from "effect";
import { expect, it } from "@effect/vitest";
import { freshDatabasePath, identityFixture, openStore, testSecretsCipher } from "../../../testing/server.ts";
import { NodeServices } from "@effect/platform-node";
import type { Scope } from "effect";
import type { Storage } from "../../server.ts";
import { sqliteStorage } from "../../server.ts";

const BEFORE_NO_REPLY = new URL("fixtures/before-no-reply.db", import.meta.url);
const BEFORE_RENAME = new URL("fixtures/no-reply-before-rename.db", import.meta.url);
const github = identityFixture("github", { owner: "ada" });
const triage = identityFixture("triage", { owner: "ada" });

function copiedDatabase(
  fixtureUrl: Readonly<URL>,
): Effect.Effect<string, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* copyFixture() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const fixture = yield* path.fromFileUrl(fixtureUrl);
    const copy = yield* freshDatabasePath;
    yield* fs.copyFile(fixture, copy);
    return copy;
  }).pipe(Effect.orDie);
}

interface Upgraded {
  readonly found: Effect.Success<ReturnType<Storage["Service"]["findIdentityByName"]>>;
  readonly made: Effect.Success<ReturnType<Storage["Service"]["setNoReply"]>>["status"];
}

function upgraded(
  storage: Storage["Service"],
): Effect.Effect<Upgraded, Effect.Error<ReturnType<Storage["Service"]["setNoReply"]>>> {
  return Effect.all(
    {
      found: storage.findIdentityByName(github.name),
      made: Effect.map(storage.setNoReply(github.name, true), ({ status }) => status),
    },
    { concurrency: 1 },
  );
}

it.effect(
  "an agent stored on SQLite before the no-reply flag isn't no-reply after the upgrade, and can be made so",
  () =>
    Effect.gen(function* upgradeSqlite() {
      const path = yield* copiedDatabase(BEFORE_NO_REPLY);
      const { storage } = yield* openStore(sqliteStorage({ cipher: testSecretsCipher, path }));
      const seen = yield* upgraded(storage);

      expect(seen).toStrictEqual({ found: github, made: "set" });
    }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect("an agent that was a feeder on SQLite before the rename is no-reply after it, and the others aren't", () =>
  Effect.gen(function* renameSqlite() {
    const path = yield* copiedDatabase(BEFORE_RENAME);
    const { storage } = yield* openStore(sqliteStorage({ cipher: testSecretsCipher, path }));
    const found = yield* Effect.all(
      [storage.findIdentityByName(github.name), storage.findIdentityByName(triage.name)],
      {
        concurrency: 1,
      },
    );

    expect(found).toStrictEqual([{ ...github, noReply: true }, triage]);
  }).pipe(Effect.provide(NodeServices.layer)),
);
