import { Array as Arr, Effect, Schema } from "effect";
import type { Fails } from "./errors.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { MessageId } from "../../../messages/index.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { isIdentityName } from "../../../identities/index.ts";
import { unreadable } from "./errors.ts";

interface ThreadFollowersSection {
  readonly listThreadFollowers: (id: MessageId) => Fails<readonly IdentityName[]>;
}

const FOLLOWERS = `SELECT i.name AS name FROM messages AS m
  CROSS JOIN identities AS i
  JOIN follows AS f ON f.identity_name = i.name AND f.thread_id = coalesce(m.reply_to, m.id)
  WHERE m.id = ? ORDER BY i.name`;

const FollowerName = Schema.String.pipe(Schema.refine(isIdentityName));

const FollowerRows = Schema.Array(Schema.Struct({ name: FollowerName }));

const decodeRows = Schema.decodeUnknownEffect(FollowerRows);

function namesIn(rows: readonly unknown[]): Fails<readonly IdentityName[]> {
  return decodeRows(rows).pipe(Effect.mapBoth({ onFailure: unreadable, onSuccess: Arr.map(({ name }) => name) }));
}

function sqlThreadFollowers(db: SqlDatabase): ThreadFollowersSection {
  return { listThreadFollowers: (id) => Effect.flatMap(db.all(FOLLOWERS, id), namesIn) };
}

export { type ThreadFollowersSection, sqlThreadFollowers };
