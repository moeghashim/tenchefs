import { Effect, Option, Schema } from "effect";
import { IdentityRow, toIdentity } from "./identity-row.ts";
import type { LoginLinksSection } from "./login-links.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { liveLink } from "./login-links-sql.ts";
import { rowOf } from "./login-credential-lookup-sqlite.ts";

const identityRow = rowOf(Schema.decodeUnknownEffect(IdentityRow));

function findPerson(db: SqlDatabase): string {
  return `SELECT i.name, i.kind, i.owner, i.admin, i.created_at, i.display_name, i.deactivated, i.avatar
    ${liveLink(db)}`;
}

function findPersonIn(db: SqlDatabase): LoginLinksSection["findLoginLinkPerson"] {
  return ({ linkHash, now }) =>
    db.get(findPerson(db), linkHash, now).pipe(
      Effect.flatMap(identityRow),
      Effect.map((found) => Option.getOrUndefined(Option.map(found, toIdentity))),
    );
}

export { findPersonIn };
