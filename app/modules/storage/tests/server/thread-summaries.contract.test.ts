import { Array as Arr, Effect, Predicate } from "effect";
import {
  appendTo,
  channelFixture as channel,
  identityName,
  isoTime,
  messageId,
  newMessageFixture as newMessage,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const MISSING = 999_999;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const AT = isoTime("2026-01-05T00:00:00.000Z");
const ADA = identityName("ada");
const DELETING = { deletedAt: AT, deletedBy: ADA };

it.effect.each(storageLayers)(
  "storage contract ($adapter): a thread's summary, from any message in it, leaves out its replies, and follows its title and closing",
  ({ layer }) =>
    Effect.gen(function* summarise() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill"));
      const parent = yield* appendTo(storage)(newMessage("grill", "parent"));
      const reply = yield* appendTo(storage)(newMessage("grill", "reply", { replyTo: parent.id }));
      const before = yield* storage.getThreadSummary(reply.id);
      yield* storage.setThreadTitle(parent.id, { title: "Release day", titleSetAt: AT, titleSetBy: ADA });
      yield* storage.closeThread(parent.id, { closedAt: AT, closedBy: ADA });
      const after = yield* storage.getThreadSummary(parent.id);
      const summary = { channel: "grill", id: parent.id, text: "parent" };

      expect([before, after]).toStrictEqual([summary, { ...summary, closedAt: AT, title: "Release day" }]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): a missing message, a deleted reply and every message of a deleted thread have no summary",
  ({ layer }) =>
    Effect.gen(function* summariseNothing() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill"));
      const kept = yield* appendTo(storage)(newMessage("grill", "kept"));
      const gone = yield* appendTo(storage)(newMessage("grill", "gone", { replyTo: kept.id }));
      const parent = yield* appendTo(storage)(newMessage("grill", "parent"));
      const reply = yield* appendTo(storage)(newMessage("grill", "reply", { replyTo: parent.id }));
      yield* storage.deleteMessage(gone.id, DELETING);
      yield* storage.deleteMessage(parent.id, DELETING);
      const summaries = yield* Effect.forEach(
        [messageId(MISSING), gone.id, parent.id, reply.id, kept.id],
        (id) => storage.getThreadSummary(id),
        ONE_AT_A_TIME,
      );

      expect(Arr.filter(summaries, Predicate.isNotUndefined)).toStrictEqual([
        { channel: "grill", id: kept.id, text: "kept" },
      ]);
    }),
);
