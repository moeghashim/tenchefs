import { Array as Arr, Effect, Option, Predicate } from "effect";
import type { Attachment, AttachmentId } from "../../../attachments/index.ts";
import {
  appendTo,
  channelFixture as channel,
  fixtureTime,
  newMessageFixture as newMessage,
  openStore,
  storageLayers,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { isAttachmentId } from "../../../attachments/index.ts";

const PHOTO_SIZE = 3;
const NOTES_SIZE = 5;
const PHOTO_WIDTH = 640;
const PHOTO_HEIGHT = 480;

function attachmentId(raw: string): AttachmentId {
  return Option.getOrThrow(Option.liftPredicate(raw, isAttachmentId));
}

const MISSING = attachmentId("missing");
const ONE = { concurrency: 1 } as const;

const photo: Attachment = {
  contentType: "image/png",
  height: PHOTO_HEIGHT,
  id: attachmentId("photo-id"),
  image: true,
  name: "photo.png",
  size: PHOTO_SIZE,
  width: PHOTO_WIDTH,
};

const notes: Attachment = {
  contentType: "application/octet-stream",
  id: attachmentId("notes-id"),
  image: false,
  name: "../notes.txt",
  size: NOTES_SIZE,
};

const clip: Attachment = { ...notes, id: attachmentId("clip-id"), mediaType: "video/mp4", name: "clip.mp4" };

const kept: Attachment = { ...notes, id: attachmentId("kept-id"), name: "kept.txt" };

it.effect.each(storageLayers)(
  "storage contract ($adapter): a message keeps its attachments, an image its size and a video its type, in order wherever it is read, and each is found by ID",
  ({ layer }) =>
    Effect.gen(function* attachmentsKept() {
      const { storage } = yield* openStore(layer);
      yield* storage.createChannel(channel("grill"));
      const message = yield* appendTo(storage)({ ...newMessage("grill", ""), attachments: [photo, notes, clip] });
      const plain = yield* appendTo(storage)(newMessage("grill", "no files"));
      const thread = yield* storage.getThread(message.id);
      const found = yield* Effect.forEach([photo.id, notes.id, clip.id, MISSING], storage.findAttachment, {
        concurrency: 1,
      });

      expect(message).toMatchObject({ attachments: [photo, notes, clip], text: "" });
      expect([thread, Arr.filter(found, Predicate.isNotUndefined)]).toStrictEqual([
        { parent: message, replies: [] },
        [photo, notes, clip],
      ]);
      expect([Arr.map(found, Predicate.isUndefined), Predicate.hasProperty(plain, "attachments")]).toStrictEqual([
        [false, false, false, true],
        false,
      ]);
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): deleting a channel hides its messages' attachments, and a restore brings them back",
  ({ layer }) =>
    Effect.gen(function* attachmentsDeleted() {
      const { storage } = yield* openStore(layer);
      yield* Effect.all([storage.createChannel(channel("grill")), storage.createChannel(channel("lounge"))], ONE);
      const parent = yield* appendTo(storage)({ ...newMessage("grill", "files"), attachments: [photo] });
      yield* Effect.all(
        [
          appendTo(storage)({ ...newMessage("grill", "reply", { replyTo: parent.id }), attachments: [notes] }),
          appendTo(storage)({ ...newMessage("lounge", "kept"), attachments: [kept] }),
        ],
        ONE,
      );
      const find = Effect.forEach([photo.id, notes.id, kept.id], storage.findAttachment, ONE);
      const deleted = yield* storage.deleteChannel(channel("grill").name, fixtureTime);
      const hidden = yield* Effect.tap(find, () => storage.restoreChannel(channel("grill").name));
      const restored = yield* find;

      expect({ deleted, hidden: Arr.map(hidden, (one) => one ?? "hidden"), restored }).toStrictEqual({
        deleted: channel("grill"),
        hidden: ["hidden", "hidden", kept],
        restored: [photo, notes, kept],
      });
    }),
);

it.effect.each(storageLayers)(
  "storage contract ($adapter): the attachments of kept and of deleted messages are listed apart, a deleted channel's among the kept",
  ({ layer }) =>
    Effect.gen(function* attachmentsListed() {
      const { storage } = yield* openStore(layer);
      yield* Effect.all([storage.createChannel(channel("grill")), storage.createChannel(channel("lounge"))], ONE);
      const gone = yield* appendTo(storage)({ ...newMessage("lounge", "gone"), attachments: [photo] });
      const hidden = yield* appendTo(storage)({ ...newMessage("grill", "hidden"), attachments: [notes] });
      const live = yield* appendTo(storage)({ ...newMessage("lounge", "live"), attachments: [kept] });
      yield* Effect.andThen(
        storage.deleteMessage(gone.id, { deletedAt: fixtureTime, deletedBy: gone.author.name }),
        storage.deleteChannel(channel("grill").name, fixtureTime),
      );
      const [deleted, remaining] = yield* Effect.forEach(
        ["deleted", "kept"] as const,
        storage.listStoredAttachments,
        ONE,
      );

      expect(deleted).toStrictEqual([
        { channel: "lounge", id: photo.id, message: gone.id, name: photo.name, size: PHOTO_SIZE },
      ]);
      expect(remaining).toStrictEqual([
        { channel: "grill", id: notes.id, message: hidden.id, name: notes.name, size: NOTES_SIZE },
        { channel: "lounge", id: kept.id, message: live.id, name: kept.name, size: NOTES_SIZE },
      ]);
    }),
);
