import type { Fails, StorageUnavailable } from "./errors.ts";
import type { Role, RoleName } from "../../../roles/index.ts";
import type { Effect } from "effect";
import type { IdentityName } from "../../../identities/index.ts";
import type { IsoTime } from "../../../time/index.ts";

interface NewRole {
  readonly name: RoleName;
  readonly createdBy: IdentityName;
  readonly createdAt: IsoTime;
}

type NameTaken = "name_taken";

type MemberAdded = Role | "identity_not_found" | undefined;

interface RolesSection {
  readonly createRole: (role: NewRole) => Fails<"created" | NameTaken>;
  readonly listRoles: Effect.Effect<readonly Role[], StorageUnavailable>;
  readonly findRole: (name: RoleName) => Fails<Role | undefined>;
  readonly listRolesOf: (identity: IdentityName) => Fails<readonly RoleName[]>;
  readonly renameRole: (name: RoleName, to: RoleName) => Fails<Role | NameTaken | undefined>;
  readonly deleteRole: (name: RoleName) => Fails<Role | undefined>;
  readonly addRoleMember: (name: RoleName, identity: IdentityName) => Fails<MemberAdded>;
  readonly removeRoleMember: (name: RoleName, identity: IdentityName) => Fails<Role | undefined>;
}

const ROLES_MIGRATION = `CREATE TABLE roles (
     name TEXT PRIMARY KEY,
     created_by TEXT,
     created_at TEXT NOT NULL
   ) STRICT;
   CREATE TABLE role_members (
     role TEXT NOT NULL,
     identity_name TEXT NOT NULL,
     PRIMARY KEY (role, identity_name)
   ) STRICT;
   CREATE INDEX role_members_by_identity ON role_members (identity_name);`;

const POSTGRES_ROLES_MIGRATION: readonly string[] = [
  `CREATE TABLE roles (
     name text COLLATE "C" PRIMARY KEY,
     created_by text COLLATE "C",
     created_at text COLLATE "C" NOT NULL
   )`,
  `CREATE TABLE role_members (
     role text COLLATE "C" NOT NULL,
     identity_name text COLLATE "C" NOT NULL,
     PRIMARY KEY (role, identity_name)
   )`,
  "CREATE INDEX role_members_by_identity ON role_members (identity_name)",
];

const POSTGRES_ROLE_MENTIONS_MIGRATION: readonly string[] = ["ALTER TABLE messages ADD COLUMN role_mentions jsonb"];

const ROLE_FORGETS_IDENTITY: readonly string[] = [
  "DELETE FROM role_members WHERE identity_name = ?",
  "UPDATE roles SET created_by = NULL WHERE created_by = ?",
];

export {
  type MemberAdded,
  type NameTaken,
  POSTGRES_ROLE_MENTIONS_MIGRATION,
  POSTGRES_ROLES_MIGRATION,
  ROLES_MIGRATION,
  ROLE_FORGETS_IDENTITY,
  type RolesSection,
};
export { POSTGRES_ATTACHMENTS_MIGRATION } from "./attachments.ts";
