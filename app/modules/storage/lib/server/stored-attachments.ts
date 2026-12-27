import { Array as Arr, Effect, Order, Schema } from "effect";
import type { Message, MessageId } from "../../../messages/index.ts";
import type { Attachment } from "../../../attachments/index.ts";
import type { ChannelName } from "../../../channels/index.ts";
import type { Fails } from "./errors.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { isAttachmentId } from "../../../attachments/index.ts";
import { isChannelName } from "../../../channels/index.ts";
import { isMessageId } from "../../../messages/index.ts";
import { unreadable } from "./errors.ts";

interface StoredAttachment extends Pick<Attachment, "id" | "name" | "size"> {
  readonly channel: ChannelName;
  readonly message: MessageId;
}

type OfMessages = "kept" | "deleted";

interface StoredAttachmentsSection {
  readonly listStoredAttachments: (of: OfMessages) => Fails<readonly StoredAttachment[]>;
}

interface MessagesByState {
  readonly deleted: readonly { readonly message: Message }[];
  readonly hidden: readonly Message[];
  readonly messages: readonly Message[];
}

const WHICH: Readonly<Record<OfMessages, string>> = {
  deleted: "m.deleted_at IS NOT NULL AND m.channel_deleted_at IS NULL",
  kept: "m.deleted_at IS NULL OR m.channel_deleted_at IS NOT NULL",
};

const StoredAttachmentRow = Schema.Struct({
  channel: Schema.String.pipe(Schema.refine(isChannelName)),
  id: Schema.String.pipe(Schema.refine(isAttachmentId)),
  message: Schema.Int.pipe(Schema.refine(isMessageId)),
  name: Schema.String,
  size: Schema.Int,
});

const decodeRows = Schema.decodeUnknownEffect(Schema.Array(StoredAttachmentRow));

const byMessage: Order.Order<StoredAttachment> = Order.mapInput(
  Order.Number,
  (attachment: StoredAttachment) => attachment.message,
);

function listSql(which: OfMessages): string {
  return `SELECT a.id, a.name, a.size, a.message_id AS message, m.channel
    FROM attachments AS a JOIN messages AS m ON m.id = a.message_id
    WHERE ${WHICH[which]} ORDER BY a.message_id, a.position`;
}

function sqlStoredAttachments(db: SqlDatabase): StoredAttachmentsSection {
  return {
    listStoredAttachments: (which) =>
      Effect.flatMap(db.all(listSql(which)), (rows) => Effect.mapError(decodeRows(rows), unreadable)),
  };
}

function storedOn({ attachments = [], channel, id: message }: Message): readonly StoredAttachment[] {
  return Arr.map(attachments, ({ id, name, size }) => ({ channel, id, message, name, size }));
}

function storedAttachmentsIn(which: OfMessages): (board: MessagesByState) => readonly StoredAttachment[] {
  return ({ deleted, hidden, messages }) => {
    const of: Readonly<Record<OfMessages, readonly Message[]>> = {
      deleted: Arr.map(deleted, ({ message }) => message),
      kept: [...messages, ...hidden],
    };
    return Arr.sort(Arr.flatMap(of[which], storedOn), byMessage);
  };
}

export { type StoredAttachmentsSection, sqlStoredAttachments, storedAttachmentsIn };
