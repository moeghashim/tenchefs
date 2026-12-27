import { Effect, Predicate, Schema } from "effect";
import type { MessagesSection, StoredThreadSummary } from "./messages.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import { MessageIdColumn } from "./message-rows-sqlite.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import type { TopLevelMessage } from "../../../messages/index.ts";
import { isChannelName } from "../../../channels/index.ts";
import { unreadable } from "./errors.ts";

const SummaryRow = Schema.Struct({
  channel: Schema.String.pipe(Schema.refine(isChannelName)),
  closed_at: Schema.NullOr(IsoTimeSchema),
  id: MessageIdColumn,
  text: Schema.String,
  title: Schema.NullOr(Schema.String),
});

const FIND_SUMMARY = `SELECT thread.id AS id, thread.channel AS channel, thread.text AS text, thread.title AS title,
    thread.closed_at AS closed_at
  FROM messages AS asked JOIN messages AS thread ON thread.id = COALESCE(asked.reply_to, asked.id)
  WHERE asked.id = ? AND asked.deleted_at IS NULL AND thread.deleted_at IS NULL`;

interface Summarised extends Pick<TopLevelMessage, "channel" | "id" | "text"> {
  readonly closedAt?: TopLevelMessage["closedAt"] | null;
  readonly title?: string | null;
}

function closedField(closedAt: Summarised["closedAt"]): Pick<StoredThreadSummary, "closedAt"> {
  if (Predicate.isNullish(closedAt)) {
    return {};
  }
  return { closedAt };
}

function titleField(title: Summarised["title"]): Pick<StoredThreadSummary, "title"> {
  if (Predicate.isNullish(title)) {
    return {};
  }
  return { title };
}

function summaryOf({ channel, closedAt, id, text, title }: Summarised): StoredThreadSummary {
  return { channel, id, text, ...closedField(closedAt), ...titleField(title) };
}

function sqlThreadSummaries(db: SqlDatabase): Pick<MessagesSection, "getThreadSummary"> {
  return {
    getThreadSummary: (id) =>
      db.get(FIND_SUMMARY, id).pipe(
        Effect.flatMap((row) => {
          if (Predicate.isUndefined(row)) {
            return Effect.undefined;
          }
          return Schema.decodeUnknownEffect(SummaryRow)(row).pipe(
            Effect.mapBoth({
              onFailure: unreadable,
              onSuccess: ({ closed_at: closedAt, ...thread }) => summaryOf({ ...thread, closedAt }),
            }),
          );
        }),
      ),
  };
}

export { sqlThreadSummaries, summaryOf };
