import { Array as Arr, Effect, Predicate, String as Str } from "effect";
import {
  channelFixture as channel,
  channelName,
  identityFixture as identity,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const DELETED_AT = channel("grill").createdAt;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const GRILL = channelName("grill");

it.effect.each(storageLayers)(
  "storage contract ($adapter): a channel's description is set and cleared, and every read shows the change",
  ({ layer }) =>
    Effect.gen(function* updateDescription() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill", { description: "Old news" }));
      const set = yield* storage.updateChannelDescription(GRILL, "Burgers on Friday");
      const found = yield* storage.findChannel(GRILL);
      const cleared = yield* storage.updateChannelDescription(GRILL, null);
      const listed = yield* storage.listChannels();

      expect(set).toStrictEqual(channel("grill", { description: "Burgers on Friday" }));
      expect(found).toStrictEqual(set);
      expect(cleared).toStrictEqual(channel("grill"));
      expect(listed).toStrictEqual([channel("grill")]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): changing the description of a missing or deleted channel changes nothing",
  ({ layer }) =>
    Effect.gen(function* updateMissing() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill", { description: "Grill it" }));
      yield* storage.deleteChannel(GRILL, DELETED_AT);
      const changed = yield* Effect.all(
        [
          storage.updateChannelDescription(GRILL, "back?"),
          storage.updateChannelDescription(channelName("nowhere"), "here?"),
        ],
        ONE_AT_A_TIME,
      );
      const restored = yield* storage.restoreChannel(GRILL);

      expect(Arr.every(changed, Predicate.isUndefined)).toBe(true);
      expect(restored).toStrictEqual(channel("grill", { description: "Grill it" }));
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a channel's creator is recorded whether or not it is subscribed, forgotten when deleted, and none for an unknown channel",
  ({ layer }) =>
    Effect.gen(function* recordCreator() {
      const { storage } = yield* openStore(layer);
      yield* storage.createIdentity(identity("e2e-bot"), hashA);
      yield* storage.createChannel(channel("grill"), nameOf("e2e-bot"), false);
      const creator = yield* storage.findChannelCreator(GRILL);
      const subscribed = yield* storage.listSubscribedChannels(nameOf("e2e-bot"));
      yield* storage.deleteIdentity(nameOf("e2e-bot"));
      const afterDelete = yield* Effect.all(
        [storage.findChannelCreator(GRILL), storage.findChannelCreator(channelName("nowhere"))],
        ONE_AT_A_TIME,
      );

      expect(creator).toBe(nameOf("e2e-bot"));
      expect(subscribed).toStrictEqual([]);
      expect(afterDelete).toStrictEqual([null, null]);
    }),
);
