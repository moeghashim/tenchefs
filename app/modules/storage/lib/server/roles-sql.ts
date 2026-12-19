import { Array as Arr, Effect, Predicate, Schema } from "effect";
import type { MemberAdded, NameTaken, RolesSection } from "./roles.ts";
import type { Role, RoleName } from "../../../roles/index.ts";
import { isRoleName, reservedRoleName } from "../../../roles/index.ts";
import type { Fails } from "./errors.ts";
import type { IdentityName } from "../../../identities/index.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import type { SqlDatabase } from "./adapters/sql-database.ts";
import { isIdentityName } from "../../../identities/index.ts";
import { unreadable } from "./errors.ts";

const ONE_AT_A_TIME = { concurrency: 1 } as const;

const IdentityNameColumn = Schema.String.pipe(Schema.refine(isIdentityName));

const RoleNameColumn = Schema.String.pipe(Schema.refine(isRoleName));

const RoleRow = Schema.Struct({
  created_at: IsoTimeSchema,
  created_by: Schema.NullOr(IdentityNameColumn),
  name: RoleNameColumn,
});

const MemberRow = Schema.Struct({ identity_name: IdentityNameColumn });

const NameRow = Schema.Struct({ role: RoleNameColumn });

const ListedRow = Schema.Struct({ name: RoleNameColumn });

function decoded<Row extends Schema.Decoder<unknown>>(schema: Row): (row: unknown) => Fails<Row["Type"]> {
  return (row) => Effect.mapError(Schema.decodeUnknownEffect(schema)(row), unreadable);
}

const NAME_IN_USE = `SELECT 1 AS found FROM roles WHERE name = ?1
  UNION ALL SELECT 1 AS found FROM identities WHERE name = ?1`;

function nameInUse(db: SqlDatabase, name: RoleName): Fails<boolean> {
  if (name === reservedRoleName) {
    return Effect.succeed(true);
  }
  return Effect.map(db.get(NAME_IN_USE, name), Predicate.isNotUndefined);
}

function membersOf(db: SqlDatabase, name: RoleName): Fails<readonly IdentityName[]> {
  return db.all("SELECT identity_name FROM role_members WHERE role = ? ORDER BY identity_name", name).pipe(
    Effect.flatMap((rows) => Effect.forEach(rows, decoded(MemberRow), ONE_AT_A_TIME)),
    Effect.map(Arr.map((row) => row.identity_name)),
  );
}

function sqlFind(db: SqlDatabase, name: RoleName): Fails<Role | undefined> {
  return Effect.gen(function* findRole() {
    const row = yield* db.get("SELECT name, created_by, created_at FROM roles WHERE name = ?", name);
    if (Predicate.isUndefined(row)) {
      return row;
    }
    const found = yield* decoded(RoleRow)(row);
    const members = yield* membersOf(db, name);
    return { createdAt: found.created_at, createdBy: found.created_by, members, name: found.name };
  });
}

function sqlRename(db: SqlDatabase, name: RoleName, to: RoleName): Fails<Role | NameTaken | undefined> {
  return db.transaction(
    Effect.gen(function* renameRole() {
      const found = yield* sqlFind(db, name);
      if (Predicate.isUndefined(found) || to === name) {
        return found;
      }
      if (yield* nameInUse(db, to)) {
        return "name_taken" as const;
      }
      yield* db.run(
        "INSERT INTO roles (name, created_by, created_at) VALUES (?, ?, ?)",
        to,
        found.createdBy,
        found.createdAt,
      );
      yield* db.run("UPDATE role_members SET role = ? WHERE role = ?", to, name);
      yield* db.run("DELETE FROM roles WHERE name = ?", name);
      return { ...found, name: to };
    }),
  );
}

function sqlDelete(db: SqlDatabase, name: RoleName): Fails<Role | undefined> {
  return db.transaction(
    Effect.tap(sqlFind(db, name), (found) => {
      if (Predicate.isUndefined(found)) {
        return Effect.void;
      }
      return Effect.andThen(
        db.run("DELETE FROM role_members WHERE role = ?", name),
        db.run("DELETE FROM roles WHERE name = ?", name),
      );
    }),
  );
}

function sqlAddMember(db: SqlDatabase, name: RoleName, identity: IdentityName): Fails<MemberAdded> {
  return db.transaction(
    Effect.gen(function* addMember() {
      const found = yield* sqlFind(db, name);
      if (Predicate.isUndefined(found)) {
        return found;
      }
      const known = yield* db.get("SELECT 1 AS found FROM identities WHERE name = ?", identity);
      if (Predicate.isUndefined(known)) {
        return "identity_not_found" as const;
      }
      yield* db.run(
        "INSERT INTO role_members (role, identity_name) VALUES (?, ?) ON CONFLICT DO NOTHING",
        name,
        identity,
      );
      return yield* sqlFind(db, name);
    }),
  );
}

function sqlRoles(db: SqlDatabase): RolesSection {
  return {
    addRoleMember: (name, identity) => sqlAddMember(db, name, identity),
    createRole: (role) =>
      db.transaction(
        Effect.gen(function* createRole() {
          if (yield* nameInUse(db, role.name)) {
            return "name_taken" as const;
          }
          yield* db.run(
            "INSERT INTO roles (name, created_by, created_at) VALUES (?, ?, ?)",
            role.name,
            role.createdBy,
            role.createdAt,
          );
          return "created" as const;
        }),
      ),
    deleteRole: (name) => sqlDelete(db, name),
    findRole: (name) => sqlFind(db, name),
    listRoles: db.all("SELECT name FROM roles ORDER BY name").pipe(
      Effect.flatMap((rows) => Effect.forEach(rows, decoded(ListedRow), ONE_AT_A_TIME)),
      Effect.flatMap((rows: readonly (typeof ListedRow.Type)[]) =>
        Effect.forEach(rows, (row) => sqlFind(db, row.name), ONE_AT_A_TIME),
      ),
      Effect.map(Arr.filter(Predicate.isNotUndefined)),
    ),
    listRolesOf: (identity) =>
      db.all("SELECT role FROM role_members WHERE identity_name = ? ORDER BY role", identity).pipe(
        Effect.flatMap((rows) => Effect.forEach(rows, decoded(NameRow), ONE_AT_A_TIME)),
        Effect.map(Arr.map((row) => row.role)),
      ),
    removeRoleMember: (name, identity) =>
      db.transaction(
        Effect.andThen(
          db.run("DELETE FROM role_members WHERE role = ? AND identity_name = ?", name, identity),
          sqlFind(db, name),
        ),
      ),
    renameRole: (name, to) => sqlRename(db, name, to),
  };
}

export { sqlRoles };
