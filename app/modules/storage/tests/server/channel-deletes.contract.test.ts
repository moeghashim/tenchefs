import { Array as Arr, Effect, Option, String as Str } from "effect";
import type { Attachment, AttachmentId } from "../../../attachments/index.ts";
import type { Storage, StorageUnavailable, StoredScheduledMessage } from "../../../storage/server.ts";
import {
  appendTo,
  callId,
  channelFixture as channel,
  channelName,
  webhookCommandFixture as command,
  fixtureTime,
  handlerFixture as handler,
  identityFixture as identity,
  isoTime,
  identityName as nameOf,
  newMessageFixture as newMessage,
  openStore,
  storageLayers,
  webhookCommandName,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Message } from "../../../messages/index.ts";
import { isAttachmentId } from "../../../attachments/index.ts";
import { nudgeIntervals } from "../../../inbox/index.ts";
import { tokenHash } from "../../../identities/index.ts";

const HASH_LENGTH = 64;
const hashA = tokenHash(Str.repeat(HASH_LENGTH)("a"));
const hashB = tokenHash(Str.repeat(HASH_LENGTH)("b"));
const webhookCommandHash = tokenHash(Str.repeat(HASH_LENGTH)("c"));
const startedAt = isoTime("2026-01-01T00:00:00.000Z");
const expiresAt = isoTime("2026-01-02T00:00:00.000Z");
const ANN = { author: { name: "ann" } } as const;
const BOB = { author: { name: "bob" } } as const;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const PAGE = { limit: 50 } as const;
const MONTH_LATER = isoTime("2026-02-01T00:00:00.000Z");
const DELETED_AT = isoTime("2026-01-03T00:00:00.000Z");
const PHOTO_SIZE = 3;
const EVERY_THREAD = { all: true, limit: 50 } as const;
const GRILL = channelName("grill");
const BOB_NAME = nameOf("bob");

function attachmentId(raw: string): AttachmentId {
  return Option.getOrThrow(Option.liftPredicate(raw, isAttachmentId));
}

const photo: Attachment = {
  contentType: "application/octet-stream",
  id: attachmentId("photo-id"),
  image: false,
  name: "photo.bin",
  size: PHOTO_SIZE,
};

interface Filled {
  readonly mention: Message;
  readonly elsewhere: Message;
  readonly schedule: StoredScheduledMessage;
}

function setUp(storage: Storage["Service"]): Effect.Effect<void, StorageUnavailable> {
  return Effect.all(
    [
      storage.createIdentity(identity("ann", { kind: "human" }), hashA),
      storage.createIdentity(identity("bob", { kind: "human" }), hashB),
      storage.addWebhookCommand(command("deploy"), handler("deploy")),
      storage.createChannel(channel("grill", { description: "Grill it" })),
      storage.createChannel(channel("lounge")),
      storage.subscribeChannel(nameOf("bob"), channelName("grill")),
      storage.subscribeChannel(nameOf("bob"), channelName("lounge")),
    ],
    { ...ONE_AT_A_TIME, discard: true },
  );
}

function callDeploy(storage: Storage["Service"]): Effect.Effect<unknown, StorageUnavailable> {
  return storage.appendWebhookCommandCall({
    delivery: {
      attempts: 0,
      callId: callId("call_1"),
      command: webhookCommandName("deploy"),
      data: { branch: "main" },
      nextAttemptAt: startedAt,
      outcome: "pending",
    },
    message: newMessage("grill", "/deploy", { ...ANN, data: { command: "deploy", data: { branch: "main" } } }),
    token: { expiresAt, handler: nameOf("deploy"), hash: webhookCommandHash },
  });
}

function scheduleIn(storage: Storage["Service"]): Effect.Effect<StoredScheduledMessage, StorageUnavailable> {
  const weekdays = {
    at: null,
    channel: channelName("grill"),
    createdAt: startedAt,
    creator: nameOf("ann"),
    cron: "0 9 * * 1-5",
    text: "standup",
    timeZone: "Europe/London",
  };
  return Effect.flatMap(storage.createScheduledMessage(weekdays), (schedule) =>
    Effect.orDie(Effect.fromNullishOr(schedule)),
  );
}

function fillGrill(storage: Storage["Service"]): Effect.Effect<Filled, StorageUnavailable> {
  return Effect.gen(function* fill() {
    yield* setUp(storage);
    const mention = yield* appendTo(storage)({
      ...newMessage("grill", "@bob look", { ...ANN, mentions: ["bob"] }),
      attachments: [photo],
    });
    yield* appendTo(storage)(newMessage("grill", "on it", { ...BOB, replyTo: mention.id }));
    yield* appendTo(storage)(newMessage("grill", "thanks", { ...ANN, replyTo: mention.id }));
    const gone = yield* appendTo(storage)(newMessage("grill", "oops", ANN));
    yield* storage.deleteMessage(gone.id, { deletedAt: fixtureTime, deletedBy: nameOf("ann") });
    yield* storage.ackMessage(nameOf("bob"), mention.id, fixtureTime);
    const schedule = yield* Effect.andThen(callDeploy(storage), scheduleIn(storage));
    const elsewhere = yield* appendTo(storage)(newMessage("lounge", "hello look", ANN));
    return { elsewhere, mention, schedule };
  });
}

interface Board {
  readonly schedules: readonly StoredScheduledMessage[];
  readonly [surface: string]: unknown;
}

function idsOf(items: readonly { readonly message: Message }[]): readonly Message["id"][] {
  return Arr.map(items, ({ message }) => message.id);
}

function boardOf(storage: Storage["Service"], mention: Message): Effect.Effect<Board, StorageUnavailable> {
  return Effect.all(
    {
      attachment: Effect.map(storage.findAttachment(photo.id), Option.fromNullishOr),
      channels: storage.listChannels(),
      grill: Effect.map(storage.findChannel(GRILL), Option.fromNullishOr),
      inbox: storage.listInbox(BOB_NAME),
      openThreads: Effect.map(storage.listOpenThreads(BOB_NAME, EVERY_THREAD), ({ threads }) => idsOf(threads)),
      page: Effect.map(storage.listChannelMessages(GRILL, PAGE), Option.fromNullishOr),
      readPositions: storage.listReadPositions(BOB_NAME),
      schedules: storage.listScheduledMessages(),
      search: Effect.map(storage.searchMessages({ authors: [], channels: [], words: ["look"] }, PAGE), ({ results }) =>
        idsOf(results),
      ),
      subscribed: storage.listSubscribedChannels(BOB_NAME),
      thread: Effect.map(storage.getThread(mention.id), Option.fromNullishOr),
    },
    ONE_AT_A_TIME,
  );
}

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a channel hides it and everything in it, and leaves the rest",
  ({ layer }) =>
    Effect.gen(function* deleteChannel() {
      const { storage } = yield* openStore(layer);
      const { elsewhere, mention } = yield* fillGrill(storage);
      const latest = yield* storage.latestMessageId;
      const deleted = yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const after = yield* boardOf(storage, mention);
      const pending = yield* storage.listPendingDeliveries;

      expect(deleted).toStrictEqual(channel("grill", { description: "Grill it" }));
      expect({ ...after, latest: yield* storage.latestMessageId, pending }).toStrictEqual({
        attachment: Option.none(),
        channels: [channel("lounge")],
        grill: Option.none(),
        inbox: [{ message: elsewhere, parent: elsewhere, reasons: ["subscribed-channel"] }],
        latest,
        openThreads: [elsewhere.id],
        page: Option.none(),
        pending: [],
        readPositions: [],
        schedules: [],
        search: [elsewhere.id],
        subscribed: [channel("lounge")],
        thread: Option.none(),
      });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a missing or already deleted channel returns nothing",
  ({ layer }) =>
    Effect.gen(function* deleteMissing() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill"));
      const first = yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const again = yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const missing = yield* storage.deleteChannel(channelName("nowhere"), DELETED_AT);

      expect(Arr.map([first, again, missing], Option.fromNullishOr)).toStrictEqual([
        Option.some(channel("grill")),
        Option.none(),
        Option.none(),
      ]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a deleted channel's name stays taken, and nothing can be posted or subscribed there",
  ({ layer }) =>
    Effect.gen(function* nameTaken() {
      const { storage } = yield* openStore(layer);
      yield* fillGrill(storage);
      yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const created = yield* storage.createChannel(channel("grill"));
      const posted = yield* storage.appendMessage(newMessage("grill", "anyone?", ANN));
      const subscribed = yield* storage.subscribeChannel(nameOf("ann"), channelName("grill"));

      expect({ created, posted, subscribed }).toStrictEqual({
        created: "name_deleted",
        posted: { status: "channel_not_found" },
        subscribed: false,
      });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): restoring a deleted channel brings it back with everything in it, as it was",
  ({ layer }) =>
    Effect.gen(function* restoreChannel() {
      const { storage } = yield* openStore(layer);
      const { mention, schedule } = yield* fillGrill(storage);
      const before = yield* boardOf(storage, mention);
      yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const restored = yield* storage.restoreChannel(channelName("grill"));
      const after = yield* boardOf(storage, mention);

      expect(restored).toStrictEqual(channel("grill", { description: "Grill it" }));
      expect(after).toStrictEqual(before);
      expect(after.schedules).toMatchObject([{ id: schedule.id }]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): restoring a channel that isn't deleted returns nothing",
  ({ layer }) =>
    Effect.gen(function* restoreMissing() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill"));
      const live = yield* storage.restoreChannel(channelName("grill"));
      const missing = yield* storage.restoreChannel(channelName("nowhere"));
      const kept = yield* storage.findChannel(channelName("grill"));

      expect(Arr.map([live, missing, kept], Option.fromNullishOr)).toStrictEqual([
        Option.none(),
        Option.none(),
        Option.some(channel("grill")),
      ]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a channel takes its messages out of everyone's Inbox, its history and Nudges",
  ({ layer }) =>
    Effect.gen(function* deleteChannelInbox() {
      const { storage } = yield* openStore(layer);
      const { elsewhere, mention } = yield* fillGrill(storage);
      yield* storage.raiseDueNudges(MONTH_LATER, nudgeIntervals);
      const before = yield* Effect.all(
        {
          history: storage.listInboxHistory(nameOf("bob"), PAGE),
          nudges: storage.listNudges(nameOf("ann"), "all"),
        },
        ONE_AT_A_TIME,
      );
      yield* storage.deleteChannel(channelName("grill"), DELETED_AT);
      const after = yield* Effect.all(
        {
          annInbox: storage.listInbox(nameOf("ann")),
          bobInbox: storage.listInbox(nameOf("bob")),
          history: storage.listInboxHistory(nameOf("bob"), PAGE),
          nudges: storage.listNudges(nameOf("ann"), "all"),
        },
        ONE_AT_A_TIME,
      );

      expect([
        Arr.some(before.history.items, ({ message }) => message.id === mention.id),
        Arr.some(before.nudges, ({ parent }) => parent.id === mention.id),
      ]).toStrictEqual([true, true]);
      expect({
        annInbox: after.annInbox,
        bobInbox: Arr.map(after.bobInbox, ({ message }) => message.id),
        history: Arr.map(after.history.items, ({ message }) => message.id),
        nudges: Arr.map(after.nudges, ({ parent }) => parent.id),
      }).toStrictEqual({
        annInbox: [],
        bobInbox: [elsewhere.id],
        history: [elsewhere.id],
        nudges: [elsewhere.id],
      });
    }),
);
