import { Array as Arr, Effect, Option, Predicate, String as Str } from "effect";
import type { ChannelName, Section, SectionId } from "../../../channels/index.ts";
import type { Storage, StorageUnavailable } from "../../server.ts";
import { expect, it } from "@effect/vitest";
import {
  fixtureTime,
  identityFixture as identity,
  identityName as nameOf,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { isChannelName, isSectionId } from "../../../channels/index.ts";
import type { Layer } from "effect";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const hashB = tokenHash(Str.repeat(HASH_LENGTH)("b"));
const FAR_PAST_THE_END = 999;
const MISSING = Option.getOrUndefined(Option.none<string>());
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const HUMAN = { kind: "human" } as const;
const ADA = nameOf("ada");
const BOB = nameOf("bob");
const UNKNOWN = Option.getOrThrow(Option.liftPredicate(FAR_PAST_THE_END, isSectionId));

function channelName(value: string): ChannelName {
  return Option.getOrThrow(Option.liftPredicate(value, isChannelName));
}

const ALPHA = channelName("alpha");
const BETA = channelName("beta");
const GAMMA = channelName("gamma");
const NOWHERE = channelName("nowhere");

interface Seeded {
  readonly storage: Storage["Service"];
  readonly work: SectionId;
  readonly play: SectionId;
}

function idNamed(sections: readonly Section[], name: string): SectionId {
  return Option.getOrThrow(Arr.findFirst(sections, (section) => section.name === name)).id;
}

function seeded<Failure, Needs>(
  layer: Layer.Layer<Storage, Failure, Needs>,
): Effect.Effect<Seeded, Failure | StorageUnavailable, Needs> {
  return Effect.gen(function* seedSections() {
    const { storage } = yield* openStore(layer);
    yield* storage.createIdentity(identity("ada", HUMAN), hashA);
    yield* storage.createIdentity(identity("bob", HUMAN), hashB);
    yield* Effect.forEach(
      [GAMMA, ALPHA, BETA],
      (name) => storage.createChannel({ createdAt: fixtureTime, name }),
      ONE_AT_A_TIME,
    );
    yield* storage.createSection(ADA, "Work");
    const sections = yield* storage.createSection(ADA, "Play");
    return { play: idNamed(sections, "Play"), storage, work: idNamed(sections, "Work") };
  });
}

function shown(sections: readonly Section[] | string | undefined): unknown {
  if (Predicate.isUndefined(sections) || Predicate.isString(sections)) {
    return sections;
  }
  return Arr.map(sections, ({ channels, name }) => [name, ...channels]);
}

it.effect.each(storageLayers)(
  "storage contract ($adapter): a new Section is expanded, empty and last, and its person's alone",
  ({ layer }) =>
    Effect.gen(function* newSections() {
      const { play, storage, work } = yield* seeded(layer);
      const adas = yield* storage.listSections(ADA);
      const bobs = yield* storage.listSections(BOB);

      expect(adas).toStrictEqual([
        { channels: [], collapsed: false, id: work, name: "Work" },
        { channels: [], collapsed: false, id: play, name: "Play" },
      ]);
      expect(bobs).toStrictEqual([]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a Section is renamed, collapsed and expanded, each leaving the rest",
  ({ layer }) =>
    Effect.gen(function* changes() {
      const { play, storage, work } = yield* seeded(layer);
      const renamed = yield* storage.changeSection(ADA, work, { name: "Projects" });
      const collapsed = yield* storage.changeSection(ADA, play, { collapsed: true });
      const expanded = yield* storage.changeSection(ADA, play, { collapsed: false });

      expect(shown(renamed)).toStrictEqual([["Projects"], ["Play"]]);
      expect(collapsed).toMatchObject([{ collapsed: false }, { collapsed: true, name: "Play" }]);
      expect(expanded).toMatchObject([{ collapsed: false }, { collapsed: false, name: "Play" }]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a Section moves to a position, or to the end when that is past it",
  ({ layer }) =>
    Effect.gen(function* moves() {
      const { play, storage } = yield* seeded(layer);
      yield* storage.createSection(ADA, "Rest");
      const first = yield* storage.changeSection(ADA, play, { position: 0 });
      const last = yield* storage.changeSection(ADA, play, { position: FAR_PAST_THE_END });
      const middle = yield* storage.changeSection(ADA, play, { position: 1 });

      expect(shown(first)).toStrictEqual([["Play"], ["Work"], ["Rest"]]);
      expect(shown(last)).toStrictEqual([["Work"], ["Rest"], ["Play"]]);
      expect(shown(middle)).toStrictEqual([["Work"], ["Play"], ["Rest"]]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a channel sits in one Section at most, and leaves it",
  ({ layer }) =>
    Effect.gen(function* placing() {
      const { play, storage, work } = yield* seeded(layer);
      yield* storage.placeChannel(ADA, GAMMA, work);
      const both = yield* storage.placeChannel(ADA, ALPHA, work);
      const moved = yield* storage.placeChannel(ADA, GAMMA, play);
      const out = yield* storage.placeChannel(ADA, GAMMA, null);
      const bobs = yield* storage.listSections(BOB);

      expect(shown(both)).toStrictEqual([["Work", "alpha", "gamma"], ["Play"]]);
      expect(shown(moved)).toStrictEqual([
        ["Work", "alpha"],
        ["Play", "gamma"],
      ]);
      expect(shown(out)).toStrictEqual([["Work", "alpha"], ["Play"]]);
      expect(bobs).toStrictEqual([]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a Section frees its channels, and its ID is not used again",
  ({ layer }) =>
    Effect.gen(function* deleting() {
      const { play, storage, work } = yield* seeded(layer);
      yield* storage.placeChannel(ADA, ALPHA, play);
      yield* storage.placeChannel(ADA, BETA, work);
      const left = yield* storage.deleteSection(ADA, play);
      const again = yield* storage.createSection(ADA, "Play");
      const placed = yield* storage.placeChannel(ADA, ALPHA, work);

      expect(shown(left)).toStrictEqual([["Work", "beta"]]);
      expect(shown(again)).toStrictEqual([["Work", "beta"], ["Play"]]);
      expect(idNamed(again, "Play")).not.toBe(play);
      expect(shown(placed)).toStrictEqual([["Work", "alpha", "beta"], ["Play"]]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): nobody changes another person's Section, or one that isn't there",
  ({ layer }) =>
    Effect.gen(function* others() {
      const { storage, work } = yield* seeded(layer);
      const outcomes = yield* Effect.all(
        [
          storage.changeSection(BOB, work, { name: "Mine" }),
          storage.deleteSection(BOB, work),
          storage.placeChannel(BOB, ALPHA, work),
          storage.changeSection(ADA, UNKNOWN, { collapsed: true }),
          storage.deleteSection(ADA, UNKNOWN),
          storage.placeChannel(ADA, ALPHA, UNKNOWN),
          storage.placeChannel(ADA, NOWHERE, work),
          storage.placeChannel(ADA, NOWHERE, null),
        ],
        ONE_AT_A_TIME,
      );
      const adas = yield* storage.listSections(ADA);

      expect(outcomes).toStrictEqual([
        MISSING,
        MISSING,
        "section_not_found",
        MISSING,
        MISSING,
        "section_not_found",
        "channel_not_found",
        "channel_not_found",
      ]);
      expect(shown(adas)).toStrictEqual([["Work"], ["Play"]]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a deleted channel drops out of its Section, and is back in it once restored",
  ({ layer }) =>
    Effect.gen(function* channelDeleted() {
      const { storage, work } = yield* seeded(layer);
      yield* Effect.forEach([ALPHA, BETA], (name) => storage.placeChannel(ADA, name, work), ONE_AT_A_TIME);
      yield* storage.deleteChannel(ALPHA, fixtureTime);
      const without = yield* storage.listSections(ADA);
      const refused = yield* storage.placeChannel(ADA, ALPHA, null);
      yield* storage.restoreChannel(ALPHA);
      const back = yield* storage.listSections(ADA);

      expect(shown(without)).toStrictEqual([["Work", "beta"], ["Play"]]);
      expect(refused).toBe("channel_not_found");
      expect(shown(back)).toStrictEqual([["Work", "alpha", "beta"], ["Play"]]);
    }),
);

it.effect.each(storageLayers)("storage contract ($adapter): deleting a person deletes their Sections", ({ layer }) =>
  Effect.gen(function* personDeleted() {
    const { storage } = yield* seeded(layer);
    const bobs = yield* storage.createSection(BOB, "Bob's");
    yield* storage.placeChannel(BOB, ALPHA, idNamed(bobs, "Bob's"));
    yield* storage.deleteIdentity(BOB);
    yield* storage.createIdentity(identity("bob", HUMAN), hashB);
    const after = yield* storage.listSections(BOB);
    const adas = yield* storage.listSections(ADA);

    expect(after).toStrictEqual([]);
    expect(shown(adas)).toStrictEqual([["Work"], ["Play"]]);
  }),
);
