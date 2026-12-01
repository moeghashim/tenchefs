import { Array as Arr, Effect, Option } from "effect";
import type { ChannelPageRequest, Storage, StorageUnavailable } from "../../../storage/server.ts";
import type { Message, TopLevelMessage } from "../../../messages/index.ts";
import {
  appendTo,
  channelFixture as channel,
  identityName,
  isoTime,
  newMessageFixture as newMessage,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const GRILL = channel("grill").name;
const EVERY = 10;
const PAGE_OF_TWO = 2;
const deleting = { deletedAt: isoTime("2026-01-05T00:00:00.000Z"), deletedBy: identityName("ada") };

type Store = Storage["Service"];
type ActivityCursor = NonNullable<Exclude<ChannelPageRequest, { readonly before: unknown }>["after"]>;

interface FourThreads {
  readonly first: Message;
  readonly second: Message;
  readonly third: Message;
  readonly fourth: Message;
}

function fourThreads(storage: Store): Effect.Effect<FourThreads, StorageUnavailable> {
  return Effect.gen(function* postFourThreads() {
    const append = appendTo(storage);
    yield* storage.createChannel(channel("grill"));
    const first = yield* append(newMessage("grill", "a"));
    const second = yield* append(newMessage("grill", "b"));
    const third = yield* append(newMessage("grill", "c"));
    const fourth = yield* append(newMessage("grill", "d"));
    yield* append(newMessage("grill", "reply to b", { replyTo: second.id }));
    yield* append(newMessage("grill", "reply to a", { replyTo: first.id }));
    return { first, fourth, second, third };
  });
}

function textsOf(messages: readonly TopLevelMessage[]): readonly string[] {
  return Arr.map(messages, (message) => message.text);
}

function pageOf(
  storage: Store,
  page: ChannelPageRequest,
): Effect.Effect<{
  readonly hasMore: boolean;
  readonly texts: readonly string[];
  readonly first: TopLevelMessage;
}> {
  return storage.listChannelMessages(GRILL, page).pipe(
    Effect.flatMap(Effect.fromNullishOr),
    Effect.map((found) => ({
      first: Option.getOrThrow(Arr.head(found.messages)),
      hasMore: found.hasMore,
      texts: textsOf(found.messages),
    })),
    Effect.orDie,
  );
}

function cursorOf(message: TopLevelMessage): ActivityCursor {
  return { activityAt: message.latestReplyAt ?? message.createdAt, id: message.id };
}

it.effect.each(storageLayers)(
  "storage contract ($adapter): a channel's threads list by their latest activity, the newest activity last on the page",
  ({ layer }) =>
    Effect.gen(function* listByActivity() {
      const { storage } = yield* openStore(layer);
      yield* fourThreads(storage);
      const page = yield* pageOf(storage, { limit: EVERY });

      expect(page.texts).toStrictEqual(["c", "d", "b", "a"]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a channel's threads page on from a cursor in activity order",
  ({ layer }) =>
    Effect.gen(function* pageByActivity() {
      const { storage } = yield* openStore(layer);
      yield* fourThreads(storage);
      const first = yield* pageOf(storage, { limit: PAGE_OF_TWO });
      const rest = yield* pageOf(storage, { after: cursorOf(first.first), limit: PAGE_OF_TWO });

      expect([first, rest]).toMatchObject([
        { hasMore: true, texts: ["b", "a"] },
        { hasMore: false, texts: ["c", "d"] },
      ]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): before reads the threads posted just before a message ID, oldest first",
  ({ layer }) =>
    Effect.gen(function* pageBefore() {
      const { storage } = yield* openStore(layer);
      const { fourth } = yield* fourThreads(storage);
      const page = yield* pageOf(storage, { before: fourth.id, limit: PAGE_OF_TWO });

      expect(page).toMatchObject({ hasMore: true, texts: ["b", "c"] });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a deleted reply no longer counts as its thread's activity",
  ({ layer }) =>
    Effect.gen(function* deletedReplyDoesNotCount() {
      const { storage } = yield* openStore(layer);
      const append = appendTo(storage);
      yield* storage.createChannel(channel("grill"));
      const older = yield* append(newMessage("grill", "a"));
      yield* append(newMessage("grill", "b"));
      const reply = yield* append(newMessage("grill", "reply to a", { replyTo: older.id }));
      const before = yield* pageOf(storage, { limit: EVERY });
      yield* storage.deleteMessage(reply.id, deleting);
      const after = yield* pageOf(storage, { limit: EVERY });

      expect([before.texts, after.texts]).toStrictEqual([
        ["b", "a"],
        ["a", "b"],
      ]);
    }),
);
