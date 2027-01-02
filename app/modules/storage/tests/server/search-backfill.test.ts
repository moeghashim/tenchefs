import { Array as Arr, Effect, FileSystem, Path, String as Str } from "effect";
import { expect, it } from "@effect/vitest";
import { freshDatabasePath, messageId, openStore, testSecretsCipher } from "../../../testing/server.ts";
import { NodeServices } from "@effect/platform-node";
import type { Scope } from "effect";
import type { SearchQuery } from "../../server.ts";
import { parseQuery } from "../../../search/index.ts";
import { sqliteStorage } from "../../server.ts";

const BEFORE_SEARCH = "fixtures/before-search.db";
const BEFORE_FOLDED_WORDS = "fixtures/before-folded-words.db";
const EVERY = { limit: 50 } as const;
const FIRST_MESSAGE = 1;
const SECOND_MESSAGE = 2;
const PARENT = messageId(FIRST_MESSAGE);
const REPLY = messageId(SECOND_MESSAGE);

function wordsOf(query: string): SearchQuery {
  return { authors: [], channels: [], words: parseQuery(query).words };
}

function copiedDatabase(
  fixtureFile: string,
): Effect.Effect<string, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* copyFixture() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const fixture = yield* path.fromFileUrl(new URL(fixtureFile, import.meta.url));
    const copy = yield* freshDatabasePath;
    yield* fs.copyFile(fixture, copy);
    return copy;
  }).pipe(Effect.orDie);
}

it.effect("the search migration indexes every message stored before search existed", () =>
  Effect.gen(function* backfill() {
    const path = yield* copiedDatabase(BEFORE_SEARCH);
    const { storage } = yield* openStore(sqliteStorage({ cipher: testSecretsCipher, path }));

    const freeze = yield* storage.searchMessages(wordsOf("deploy freeze"), EVERY);
    const login = yield* storage.searchMessages(wordsOf("login"), EVERY);

    expect(Arr.map(freeze.results, ({ message }) => message.id)).toStrictEqual([PARENT]);
    expect(login.results).toMatchObject([{ message: { id: REPLY, kind: "reply" }, threadClosed: false }]);
  }).pipe(Effect.provide(NodeServices.layer)),
);

it.effect("every word stored on SQLite before the index folded words as a query does is found after the upgrade", () =>
  Effect.gen(function* refold() {
    const path = yield* copiedDatabase(BEFORE_FOLDED_WORDS);
    const { storage } = yield* openStore(sqliteStorage({ cipher: testSecretsCipher, path }));
    const found = yield* Effect.forEach(
      ["원인", "ガイド", "й", "cafe"],
      (query) =>
        Effect.map(storage.searchMessages(wordsOf(query), EVERY), ({ results }) =>
          Arr.map(results, ({ message }) => message.text),
        ),
      { concurrency: 1 },
    );

    expect(found).toStrictEqual([
      [`see ${Str.normalize("NFD")("원인")} here`, `see ${Str.normalize("NFC")("원인")} here`],
      ["see ガイド here"],
      ["see й here"],
      ["see café here"],
    ]);
  }).pipe(Effect.provide(NodeServices.layer)),
);
