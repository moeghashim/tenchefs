import { Array as Arr, Effect, Schema } from "effect";
import type { Avatar, AvatarId } from "../../../avatars/index.ts";
import type { DisplayName, Identity, IdentityName, TokenHash } from "../../../identities/index.ts";
import { isDisplayName, isIdentityName, isOwner } from "../../../identities/index.ts";
import type { Description } from "../../../identities/client.ts";
import type { Fails } from "./errors.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { isAvatarId } from "../../../avatars/index.ts";
import { isDescription } from "../../../identities/client.ts";
import { unreadable } from "./errors.ts";

type FindIdentity = (name: IdentityName) => Identity | undefined;

const NOT_ADMIN = 0;
const ADMIN = 1;
const ACTIVE = 0;
const DEACTIVATED = 1;
const NOT_NO_REPLY = 0;
const NO_REPLY = 1;
const ALERTS_OFF = 0;
const ALERTS_ON = 1;

const IDENTITY_COLUMNS =
  "name, kind, owner, admin, created_at, display_name, description, deactivated, brought_in_by, avatar, no_reply, offline_alerts";

const OwnerColumn = Schema.String.pipe(Schema.refine(isOwner));

const DisplayNameColumn = Schema.String.pipe(Schema.refine(isDisplayName));

const DescriptionColumn = Schema.String.pipe(Schema.refine(isDescription));

const IdentityNameColumn = Schema.String.pipe(Schema.refine(isIdentityName));

const AvatarIdColumn = Schema.String.pipe(Schema.refine(isAvatarId));

const sharedColumns = {
  admin: Schema.Literals([NOT_ADMIN, ADMIN]),
  avatar: Schema.NullOr(AvatarIdColumn),
  created_at: IsoTimeSchema,
  deactivated: Schema.Literals([ACTIVE, DEACTIVATED]),
  display_name: Schema.NullOr(DisplayNameColumn),
  name: IdentityNameColumn,
};

const HumanRow = Schema.Struct({
  ...sharedColumns,
  brought_in_by: Schema.optionalKey(Schema.Null),
  description: Schema.optionalKey(Schema.Null),
  kind: Schema.Literal("human"),
  no_reply: Schema.optionalKey(Schema.Literal(NOT_NO_REPLY)),
  offline_alerts: Schema.optionalKey(Schema.Literal(ALERTS_ON)),
  owner: Schema.Null,
});

const AgentRow = Schema.Struct({
  ...sharedColumns,
  brought_in_by: Schema.NullOr(IdentityNameColumn),
  description: Schema.NullOr(DescriptionColumn),
  kind: Schema.Literal("agent"),
  no_reply: Schema.Literals([NOT_NO_REPLY, NO_REPLY]),
  offline_alerts: Schema.Literals([ALERTS_OFF, ALERTS_ON]),
  owner: OwnerColumn,
});

const IdentityRow = Schema.Union([HumanRow, AgentRow]);

function displayNameOf(row: typeof IdentityRow.Type): { readonly displayName?: DisplayName } {
  if (row.display_name === null) {
    return {};
  }
  return { displayName: row.display_name };
}

function avatarOf(avatar: AvatarId | null): { readonly avatar?: Avatar } {
  if (avatar === null) {
    return {};
  }
  return { avatar: { id: avatar } };
}

function descriptionOf(description: Description | null): { readonly description?: Description } {
  if (description === null) {
    return {};
  }
  return { description };
}

function broughtInByOf(broughtInBy: IdentityName | null): { readonly broughtInBy?: IdentityName } {
  if (broughtInBy === null) {
    return {};
  }
  return { broughtInBy };
}

function deactivatedOf(row: typeof IdentityRow.Type): { readonly deactivated?: true } {
  if (row.deactivated === DEACTIVATED) {
    return { deactivated: true };
  }
  return {};
}

function noReplyOf(noReply: typeof AgentRow.Type.no_reply): { readonly noReply?: true } {
  if (noReply === NO_REPLY) {
    return { noReply: true };
  }
  return {};
}

function offlineAlertsOf(offlineAlerts: typeof AgentRow.Type.offline_alerts): { readonly offlineAlerts?: false } {
  if (offlineAlerts === ALERTS_OFF) {
    return { offlineAlerts: false };
  }
  return {};
}

function toIdentity(row: typeof IdentityRow.Type): Identity {
  const fields = {
    admin: row.admin === ADMIN,
    createdAt: row.created_at,
    name: row.name,
    ...displayNameOf(row),
    ...deactivatedOf(row),
    ...avatarOf(row.avatar),
  };
  if (row.kind === "human") {
    return { ...fields, kind: "human" };
  }
  const described = { ...fields, ...descriptionOf(row.description), ...noReplyOf(row.no_reply) };
  const alerted = { ...described, ...offlineAlertsOf(row.offline_alerts) };
  return { ...alerted, ...broughtInByOf(row.brought_in_by), kind: "agent", owner: row.owner };
}

const CountRow = Schema.Struct({ count: Schema.Int });

function broughtInByColumn(identity: Identity): IdentityName | null {
  if (identity.kind === "agent") {
    return identity.broughtInBy ?? null;
  }
  return null;
}

function counted(db: SqlDatabase, sql: string, ...params: readonly string[]): Fails<number> {
  return db.get(sql, ...params).pipe(
    Effect.flatMap((row) => Schema.decodeUnknownEffect(CountRow)(row).pipe(Effect.mapError(unreadable))),
    Effect.map((row) => row.count),
  );
}

function ownerOf(identity: Identity): IdentityName | null {
  if (identity.kind === "agent") {
    return identity.owner;
  }
  return null;
}

function adminColumn(identity: Identity): number {
  if (identity.admin) {
    return ADMIN;
  }
  return NOT_ADMIN;
}

interface Keeping {
  readonly identity: Identity;
  readonly hash: TokenHash | undefined;
}

const NO_TOKENS: readonly TokenHash[] = [];

function tokensKeptFor({ hash, identity }: Keeping): readonly TokenHash[] {
  if (identity.kind === "agent") {
    return Arr.fromNullishOr(hash);
  }
  return NO_TOKENS;
}

function insertIdentity(db: SqlDatabase): (identity: Identity, hash: TokenHash | undefined) => Fails<void> {
  return (identity, hash) =>
    Effect.andThen(
      db.run(
        `INSERT INTO identities (name, kind, owner, admin, created_at, display_name, brought_in_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        identity.name,
        identity.kind,
        ownerOf(identity),
        adminColumn(identity),
        identity.createdAt,
        identity.displayName ?? null,
        broughtInByColumn(identity),
      ),
      Effect.forEach(
        tokensKeptFor({ hash, identity }),
        (held) =>
          db.run("INSERT INTO tokens (token_hash, identity_name, revoked) VALUES (?, ?, FALSE)", held, identity.name),
        { concurrency: 1, discard: true },
      ),
    );
}

export {
  AgentRow,
  type FindIdentity,
  IDENTITY_COLUMNS,
  IdentityRow,
  counted,
  insertIdentity,
  toIdentity,
  tokensKeptFor,
};
