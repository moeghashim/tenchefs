import type { AgentIdentity, Identity, IdentityName } from "../../../identities/index.ts";
import { Effect, Predicate, Schema } from "effect";
import { IDENTITY_COLUMNS, IdentityRow, toIdentity } from "./identity-row.ts";
import type { Fails } from "./errors.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { unreadable } from "./errors.ts";

type SetNoReplyResult =
  | { readonly status: "set"; readonly identity: Identity }
  | { readonly status: "human" }
  | { readonly status: "not_found" };

type SetOfflineAlertsResult = SetNoReplyResult;

interface NoRepliesSection {
  readonly setNoReply: (name: IdentityName, noReply: boolean) => Fails<SetNoReplyResult>;
  readonly setOfflineAlerts: (name: IdentityName, on: boolean) => Fails<SetOfflineAlertsResult>;
}

interface MemoryIdentityMap {
  readonly identities: Map<IdentityName, Identity>;
  readonly open: <Value>(work: () => Value) => Fails<Value>;
}

type Flagged = (agent: AgentIdentity, on: boolean) => AgentIdentity;

const NOT_FOUND: SetNoReplyResult = { status: "not_found" };
const HUMAN: SetNoReplyResult = { status: "human" };
const SELECT_IDENTITY = `SELECT ${IDENTITY_COLUMNS} FROM identities WHERE name = ?`;

function withNoReply(agent: AgentIdentity, noReply: boolean): AgentIdentity {
  const { noReply: _cleared, ...rest } = agent;
  if (noReply) {
    return { ...rest, noReply: true };
  }
  return rest;
}

function alerted(agent: AgentIdentity, on: boolean): AgentIdentity {
  const { offlineAlerts: _cleared, ...rest } = agent;
  if (on) {
    return rest;
  }
  return { ...rest, offlineAlerts: false };
}

function memoryFlag({ identities, open }: MemoryIdentityMap, flagged: Flagged) {
  return (name: IdentityName, on: boolean): Fails<SetNoReplyResult> =>
    open(() => {
      const identity = identities.get(name);
      if (Predicate.isUndefined(identity)) {
        return NOT_FOUND;
      }
      if (identity.kind === "human") {
        return HUMAN;
      }
      const changed = flagged(identity, on);
      identities.set(name, changed);
      return { identity: { ...changed }, status: "set" };
    });
}

function memoryNoReplies(map: MemoryIdentityMap): NoRepliesSection {
  return { setNoReply: memoryFlag(map, withNoReply), setOfflineAlerts: memoryFlag(map, alerted) };
}

function sqlFlag(db: SqlDatabase, column: "no_reply" | "offline_alerts") {
  return (name: IdentityName, on: boolean): Fails<SetNoReplyResult> =>
    db.transaction(
      Effect.gen(function* setFlagRow() {
        yield* db.run(`UPDATE identities SET ${column} = ? WHERE name = ? AND kind = 'agent'`, Number(on), name);
        const row = yield* db.get(SELECT_IDENTITY, name);
        if (Predicate.isUndefined(row)) {
          return NOT_FOUND;
        }
        const decoded = yield* Schema.decodeUnknownEffect(IdentityRow)(row).pipe(Effect.mapError(unreadable));
        const identity = toIdentity(decoded);
        if (identity.kind === "human") {
          return HUMAN;
        }
        return { identity, status: "set" } as const;
      }),
    );
}

function sqlNoReplies(db: SqlDatabase): NoRepliesSection {
  return { setNoReply: sqlFlag(db, "no_reply"), setOfflineAlerts: sqlFlag(db, "offline_alerts") };
}

export { type NoRepliesSection, type SetNoReplyResult, type SetOfflineAlertsResult, memoryNoReplies, sqlNoReplies };
