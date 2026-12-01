import { Array as Arr, Effect, Predicate } from "effect";
import type { ChannelPageRequest, MessagesSection, StoredPage } from "./messages.ts";
import type { Message, TopLevelMessage } from "../../../messages/index.ts";
import { messageColumns, toMessage } from "./message-rows-sqlite.ts";
import type { ActivityPageRequest } from "./thread-activity.ts";
import type { ChannelName } from "../../../channels/index.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import type { StorageUnavailable } from "./errors.ts";
import { channelExists } from "./messages-sqlite.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;
type BeforePageRequest = Extract<ChannelPageRequest, { readonly before: unknown }>;

interface Paging<Page> {
  readonly db: SqlDatabase;
  readonly channel: ChannelName;
  readonly page: Page;
}

const ONE_MORE = 1;
const ALL_IDS = Number.MAX_SAFE_INTEGER;
const AFTER_EVERY_TIME = "\u{10FFFF}";
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const NEWEST_ACTIVITY: readonly [string, number] = [AFTER_EVERY_TIME, ALL_IDS];

function activitySql(db: SqlDatabase): string {
  return `WITH threads AS (
    SELECT parent.id AS thread_id, coalesce(
      (SELECT latest.created_at FROM messages AS latest WHERE latest.reply_to = parent.id AND latest.deleted_at IS NULL
        ORDER BY latest.id DESC LIMIT 1),
      parent.created_at
    ) AS activity_at
    FROM messages AS parent
    WHERE parent.channel = ? AND parent.reply_to IS NULL AND parent.deleted_at IS NULL
  )
  SELECT ${messageColumns(db)} FROM messages JOIN threads ON messages.id = threads.thread_id
  WHERE (activity_at, messages.id) < (?, ?)
  ORDER BY activity_at DESC, messages.id DESC LIMIT ?`;
}

function isTopLevel(message: Message): message is TopLevelMessage {
  return message.kind === "top-level";
}

function startOf({ after }: ActivityPageRequest): readonly [string, number] {
  if (Predicate.isUndefined(after)) {
    return NEWEST_ACTIVITY;
  }
  return [after.activityAt, after.id];
}

function pageOfRows(rows: readonly unknown[], limit: number): Fails<StoredPage> {
  return Effect.map(Effect.forEach(rows, toMessage, ONE_AT_A_TIME), (messages: readonly Message[]) => {
    const threads = Arr.filter(messages, isTopLevel);
    return { hasMore: threads.length > limit, messages: Arr.reverse(Arr.take(threads, limit)) };
  });
}

function activityPageOf({ channel, db, page }: Paging<ActivityPageRequest>): Fails<StoredPage> {
  return db
    .all(activitySql(db), channel, ...startOf(page), page.limit + ONE_MORE)
    .pipe(Effect.flatMap((rows) => pageOfRows(rows, page.limit)));
}

function beforePageOf({ channel, db, page }: Paging<BeforePageRequest>): Fails<StoredPage> {
  const sql = `SELECT ${messageColumns(db)} FROM messages
    WHERE channel = ? AND reply_to IS NULL AND deleted_at IS NULL AND id < ? ORDER BY id DESC LIMIT ?`;
  return db
    .all(sql, channel, page.before, page.limit + ONE_MORE)
    .pipe(Effect.flatMap((rows) => pageOfRows(rows, page.limit)));
}

function pageOf(paging: Paging<ChannelPageRequest>): Fails<StoredPage> {
  const { page } = paging;
  if ("before" in page) {
    return beforePageOf({ ...paging, page });
  }
  return activityPageOf({ ...paging, page });
}

function sqlChannelPages(db: SqlDatabase): Pick<MessagesSection, "listChannelMessages"> {
  return {
    listChannelMessages: (channel, page) =>
      Effect.flatMap(channelExists({ channel, db }), (exists) => {
        if (exists) {
          return pageOf({ channel, db, page });
        }
        return Effect.undefined;
      }),
  };
}

export { sqlChannelPages };
