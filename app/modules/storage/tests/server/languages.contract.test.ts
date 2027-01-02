import { Effect, Option, String as Str } from "effect";
import { expect, it } from "@effect/vitest";
import {
  identityFixture as identity,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { isLanguageTag } from "../../../language/index.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const HASH = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const HUMAN = { kind: "human" } as const;
const ADA = nameOf("ada");
const CHINESE = Option.getOrThrow(Option.liftPredicate("zh-CN", isLanguageTag));

it.effect.each(storageLayers)(
  "storage contract ($adapter): a person's language is kept until they clear it",
  ({ layer }) =>
    Effect.gen(function* keeping() {
      const { storage } = yield* openStore(layer);
      yield* storage.createIdentity(identity("ada", HUMAN), HASH);
      const before = yield* storage.languageOf(ADA);
      yield* storage.chooseLanguage(ADA, CHINESE);
      const chosen = yield* storage.languageOf(ADA);
      yield* storage.chooseLanguage(ADA, null);
      const cleared = yield* storage.languageOf(ADA);

      expect([before, chosen, cleared]).toStrictEqual([null, CHINESE, null]);
    }),
);

it.effect.each(storageLayers)("storage contract ($adapter): a deleted person's language goes with them", ({ layer }) =>
  Effect.gen(function* forgetting() {
    const { storage } = yield* openStore(layer);
    yield* storage.createIdentity(identity("ada", HUMAN), HASH);
    yield* storage.chooseLanguage(ADA, CHINESE);
    yield* storage.deleteIdentity(ADA);
    const gone = yield* storage.languageOf(ADA);
    yield* storage.createIdentity(identity("ada", HUMAN), HASH);
    const again = yield* storage.languageOf(ADA);

    expect([gone, again]).toStrictEqual([null, null]);
  }),
);
