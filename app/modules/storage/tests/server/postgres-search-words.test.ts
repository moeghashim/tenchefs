import { Array as Arr, Effect } from "effect";
import type { Storage, StorageUnavailable } from "../../server.ts";
import {
  appendTo,
  channelFixture,
  downgradePostgres,
  emptyPostgresDatabase,
  newMessageFixture,
  openStore,
  testSecretsCipher,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { parseQuery } from "../../../search/index.ts";
import { postgresStorage } from "../../server.ts";

const EVERY = { limit: 50 } as const;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const STORED = ["원인", "ガイド", "й", "café"];

function textsFound(storage: Storage["Service"], query: string): Effect.Effect<readonly string[], StorageUnavailable> {
  return Effect.map(
    storage.searchMessages({ authors: [], channels: [], words: parseQuery(query).words }, EVERY),
    ({ results }) => Arr.map(results, ({ message }) => message.text),
  );
}

function storeWords(storage: Storage["Service"]): Effect.Effect<void, StorageUnavailable> {
  return Effect.andThen(
    storage.createChannel(channelFixture("grill")),
    Effect.forEach(STORED, (word) => appendTo(storage)(newMessageFixture("grill", word)), {
      ...ONE_AT_A_TIME,
      discard: true,
    }),
  );
}

it.effect(
  "every word stored on Postgres before the index folded words as a query does is found after the upgrade",
  () =>
    Effect.scoped(
      Effect.gen(function* refold() {
        const url = yield* emptyPostgresDatabase;
        const first = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        yield* storeWords(first.storage);
        yield* first.close;
        yield* downgradePostgres({ statements: [], url });
        const second = yield* openStore(postgresStorage({ cipher: testSecretsCipher, url }));
        const found = yield* Effect.forEach(STORED, (word) => textsFound(second.storage, word), ONE_AT_A_TIME);
        yield* second.close;

        expect(found).toStrictEqual(Arr.map(STORED, (word) => [word]));
      }),
    ),
);
