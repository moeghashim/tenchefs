/**
 * Roles on the backend: the `Roles` service over `Storage`, and the routes that list, get, create, rename and delete
 * roles and add or remove their members. Any identity lists and gets roles; only an admin changes them. Roles and
 * identities share one namespace, and `my-agents` and `here` are reserved, which `Storage` checks in the same change that writes.
 * Every change is published for the live stream, which sends it to every identity. The routes sit behind the server's
 * token gate.
 */
import {
  AddRoleMemberRequestSchema,
  CreateRoleRequestSchema,
  ListRolesResponseSchema,
  RenameRoleRequestSchema,
  RoleDeletedEventSchema,
  RoleEventSchema,
  RoleResponseSchema,
} from "./lib/server/wire.ts";
import { Caller, requireAdmin } from "../identities/server.ts";
import { Context, DateTime, Effect, Layer, Option, PubSub } from "effect";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import type { Role, RoleDeletedEvent, RoleEvent, RoleName } from "./index.ts";
import { asMember, found, missingMember, named, roleExists } from "./lib/server/rules.ts";
import { roleMemberPath, roleMembersPath, rolePath, rolesPath } from "./index.ts";
import type { Refusal } from "../http/index.ts";
import type { Route } from "../http/server.ts";
import type { Scope } from "effect";
import { Storage } from "../storage/server.ts";
import type { StorageUnavailable } from "../storage/server.ts";
import { isoTimeOf } from "../time/server.ts";

const CREATED = 201;

type Member = Role["members"][number];

type RoleChange = RoleEvent | RoleDeletedEvent;

type Answer = Effect.Effect<Role, Refusal | StorageUnavailable>;

interface RolesNeeds {
  readonly storage: Storage["Service"];
  readonly publish: (change: RoleChange) => Effect.Effect<boolean>;
}

function changed(publish: RolesNeeds["publish"]): (role: Role) => Effect.Effect<boolean> {
  return (role) => publish({ role, type: "role" });
}

function renamedFrom(role: Role, name: RoleName): { readonly renamedFrom?: RoleName } {
  if (role.name === name) {
    return {};
  }
  return { renamedFrom: name };
}

function rolesOn({ publish, storage }: RolesNeeds): Omit<RolesService, "changes"> {
  return {
    addMember: (name, identity) =>
      Effect.gen(function* addMember() {
        const role = yield* named(name);
        const outcome = yield* storage.addRoleMember(role, identity).pipe(found(name));
        if (outcome === "identity_not_found") {
          return yield* Effect.fail(missingMember(identity));
        }
        return outcome;
      }).pipe(Effect.tap(changed(publish))),
    create: (creator, name) =>
      Effect.gen(function* createRole() {
        const now = yield* DateTime.now;
        const createdAt = isoTimeOf(now);
        const outcome = yield* storage.createRole({ createdAt, createdBy: creator, name });
        if (outcome === "name_taken") {
          return yield* Effect.fail(roleExists(name));
        }
        return { createdAt, createdBy: creator, members: [], name };
      }).pipe(Effect.tap(changed(publish))),
    get: (name) => Effect.flatMap(named(name), (role) => storage.findRole(role).pipe(found(name))),
    list: storage.listRoles,
    remove: (name) =>
      Effect.flatMap(named(name), (role) => storage.deleteRole(role).pipe(found(name))).pipe(
        Effect.tap((role) => publish({ role, type: "role-deleted" })),
      ),
    removeMember: (name, identity) =>
      Effect.gen(function* removeMember() {
        const role = yield* named(name);
        const removed = Option.match(asMember(identity), {
          onNone: () => storage.findRole(role),
          onSome: (member) => storage.removeRoleMember(role, member),
        });
        return yield* removed.pipe(found(name));
      }).pipe(Effect.tap(changed(publish))),
    rename: (name, to) =>
      Effect.gen(function* renameRole() {
        const role = yield* named(name);
        const outcome = yield* storage.renameRole(role, to).pipe(found(name));
        if (outcome === "name_taken") {
          return yield* Effect.fail(roleExists(to));
        }
        yield* publish({ ...renamedFrom(outcome, role), role: outcome, type: "role" });
        return outcome;
      }),
  };
}

export interface RolesService {
  /** Every role, sorted by name. */
  readonly list: Effect.Effect<readonly Role[], StorageUnavailable>;
  /** The role named `name`. Refuses with 404 `role_not_found` when there is none. */
  readonly get: (name: string) => Answer;
  /**
   * Makes a role with no members, created by `creator` now. Refuses with 409 `role_exists` when a role or identity has
   * the name, or it is reserved.
   */
  readonly create: (creator: Member, name: RoleName) => Answer;
  /** Renames the role `name` to `to`. Refuses with 404 `role_not_found`, or 409 `role_exists` as `create` does. */
  readonly rename: (name: string, to: RoleName) => Answer;
  /** Deletes the role `name`, answering it as it was. Refuses with 404 `role_not_found`. */
  readonly remove: (name: string) => Answer;
  /** Adds `identity` to the role `name`. Refuses with 404 `role_not_found`, or 404 `identity_not_found`. */
  readonly addMember: (name: string, identity: Member) => Answer;
  /** Removes `identity` from the role `name`; one not in it is no change. Refuses with 404 `role_not_found`. */
  readonly removeMember: (name: string, identity: string) => Answer;
  /** Every role change from now on, for as long as the scope lasts: the live stream sends each to every identity. */
  readonly changes: Effect.Effect<PubSub.Subscription<RoleChange>, never, Scope.Scope>;
}

export class Roles extends Context.Service<Roles, RolesService>()("@ai-hero/cookout/roles/server/Roles") {}

/** `Roles` on the running `Storage`. */
export const rolesLayer: Layer.Layer<Roles, never, Storage> = Layer.effect(
  Roles,
  Effect.gen(function* rolesOnStorage() {
    const storage = yield* Storage;
    const hub = yield* PubSub.unbounded<RoleChange>();
    return {
      ...rolesOn({ publish: (change) => PubSub.publish(hub, change), storage }),
      changes: PubSub.subscribe(hub),
    };
  }),
);

/**
 * The role routes, for the server's route list. They need `Roles`, which `rolesLayer` provides, and `Caller`, which
 * the token gate provides.
 */
export const roleRoutes: readonly Route<Caller | Roles>[] = [
  {
    handle: () =>
      Effect.gen(function* listRolesRoute() {
        const roles = yield* Roles;
        const listed = yield* roles.list;
        return yield* HttpServerResponse.schemaJson(ListRolesResponseSchema)({ roles: listed });
      }),
    method: "GET",
    path: rolesPath,
  },
  {
    handle: () =>
      Effect.gen(function* createRoleRoute() {
        yield* requireAdmin;
        const { name } = yield* HttpServerRequest.schemaBodyJson(CreateRoleRequestSchema, { errors: "all" });
        const caller = yield* Caller;
        const roles = yield* Roles;
        const role = yield* roles.create(caller.name, name);
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role }, { status: CREATED });
      }),
    method: "POST",
    path: rolesPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* getRoleRoute() {
        const roles = yield* Roles;
        const role = yield* roles.get(String(params["name"]));
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role });
      }),
    method: "GET",
    path: rolePath,
  },
  {
    handle: (params) =>
      Effect.gen(function* renameRoleRoute() {
        yield* requireAdmin;
        const { name } = yield* HttpServerRequest.schemaBodyJson(RenameRoleRequestSchema, { errors: "all" });
        const roles = yield* Roles;
        const role = yield* roles.rename(String(params["name"]), name);
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role });
      }),
    method: "PATCH",
    path: rolePath,
  },
  {
    handle: (params) =>
      Effect.gen(function* deleteRoleRoute() {
        yield* requireAdmin;
        const roles = yield* Roles;
        const role = yield* roles.remove(String(params["name"]));
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role });
      }),
    method: "DELETE",
    path: rolePath,
  },
  {
    handle: (params) =>
      Effect.gen(function* addRoleMemberRoute() {
        yield* requireAdmin;
        const { identity } = yield* HttpServerRequest.schemaBodyJson(AddRoleMemberRequestSchema, { errors: "all" });
        const roles = yield* Roles;
        const role = yield* roles.addMember(String(params["name"]), identity);
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role });
      }),
    method: "POST",
    path: roleMembersPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* removeRoleMemberRoute() {
        yield* requireAdmin;
        const roles = yield* Roles;
        const role = yield* roles.removeMember(String(params["name"]), String(params["identity"]));
        return yield* HttpServerResponse.schemaJson(RoleResponseSchema)({ role });
      }),
    method: "DELETE",
    path: roleMemberPath,
  },
];

/** The Schemas of a role's events, for the live stream. */
export { RoleDeletedEventSchema, RoleEventSchema } from "./lib/server/wire.ts";

/** The response Schemas of the role routes, for the SDK's generated validators. */
export const roleResponseSchemas = {
  ListRolesResponse: ListRolesResponseSchema,
  RoleDeletedEvent: RoleDeletedEventSchema,
  RoleEvent: RoleEventSchema,
  RoleResponse: RoleResponseSchema,
};

/** Whom each role a message's text names reaches, for posting: the one place that knows a role's reach. */
export { roleMentionsIn } from "./lib/server/reach.ts";
