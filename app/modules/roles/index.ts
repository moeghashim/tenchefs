/**
 * Roles on the wire, shared by the server, the SDK and the web: the `RoleName` brand and its check, the reserved name,
 * the role as the server shows it, the requests and answers of the role routes, their paths, the live stream's role
 * events, and the error codes the routes refuse with. A role is a named set of identities that a message mentions all
 * at once with `@<role>` (GLOSSARY.md); roles and identities share one namespace.
 */
import type { IdentityName } from "../identities/index.ts";
import type { IsoTime } from "../time/index.ts";
import { plainNamePattern } from "../identities/index.ts";

declare const brand: unique symbol;

/** A role's name: a plain name, as an owner's is (1–64 lowercase letters, digits or `-`), that no identity has. */
export type RoleName = string & { readonly [brand]: "RoleName" };

/** The rule every role name follows, for the backend's Schemas: the plain-name rule. */
export const roleNamePattern = plainNamePattern;

/** A name no role or identity can take: `@my-agents` reaches the author's own agents. */
export const reservedRoleName = "my-agents";

/** A name no role or identity can take: `@here`, in a person's reply, reaches everyone who follows its thread. */
export const hereName = "here";

/**
 * Whether no role or identity can take `name`, because `@<name>` already means something: `my-agents` or `here`.
 * @param name The name to check.
 * @returns Whether the name is reserved.
 */
export function isReservedName(name: string): boolean {
  return name === reservedRoleName || name === hereName;
}

/**
 * Whether `value` follows the role-name rule; if so, it is a `RoleName`. The reserved names follow it too: the
 * server refuses them when a role or identity is created.
 * @param value The name to check.
 * @returns Whether `value` is a `RoleName`.
 */
export function isRoleName(value: string): value is RoleName {
  return roleNamePattern.test(value);
}

/** A role as the server shows it. */
export interface Role {
  readonly name: RoleName;
  /** The identities in the role, people or agents, sorted by name. */
  readonly members: readonly IdentityName[];
  /** The identity that created it, or null once that identity is deleted. */
  readonly createdBy: IdentityName | null;
  readonly createdAt: IsoTime;
}

/**
 * A role a message mentions (`@<role>`, `@my-agents` or `@here`), and the identities it reached when the message was
 * posted, sorted by name. Renaming or deleting the role, or changing its members, later changes nothing.
 */
export interface RoleMention {
  readonly role: RoleName;
  readonly reached: readonly IdentityName[];
}

/** The body of `POST /v1/roles`. The server checks the name. */
export interface CreateRoleRequest {
  readonly name: string;
}

/** The body of `PATCH /v1/roles/:name`: the role's new name, checked by the same rule as create. */
export interface RenameRoleRequest {
  readonly name: string;
}

/** The body of `POST /v1/roles/:name/members`: the identity to add. */
export interface AddRoleMemberRequest {
  readonly identity: string;
}

/** The answer to creating, getting or changing a role. */
export interface RoleResponse {
  readonly role: Role;
}

/** The answer to `GET /v1/roles`: every role, sorted by name. */
export interface ListRolesResponse {
  readonly roles: readonly Role[];
}

/** A role just created or changed (renamed, or a member added or removed), sent on every stream. It has no SSE `id`. */
export interface RoleEvent {
  readonly type: "role";
  readonly role: Role;
  /** For a rename, the name the role had before. */
  readonly renamedFrom?: RoleName;
}

/** A role just deleted, as it was, sent on every stream. It has no SSE `id`. */
export interface RoleDeletedEvent {
  readonly type: "role-deleted";
  readonly role: Role;
}

/** `GET /v1/roles` lists roles, for any identity; `POST /v1/roles` creates one, for an admin. */
export const rolesPath = "/v1/roles";

/** `GET /v1/roles/:name`: one role, for any identity. `PATCH` renames it and `DELETE` deletes it, for an admin. */
export const rolePath = "/v1/roles/:name";

/** `POST /v1/roles/:name/members`: adds an identity to the role, for an admin. */
export const roleMembersPath = "/v1/roles/:name/members";

/** `DELETE /v1/roles/:name/members/:identity`: removes an identity from the role, for an admin. */
export const roleMemberPath = "/v1/roles/:name/members/:identity";

/** The codes the role routes refuse with: a name a role or identity has, or the reserved one (409), and a missing role (404). */
export const roleErrorCodes = ["role_exists", "role_not_found"] as const;

/** Reading and changing roles. */
export interface RoleCalls {
  /** `GET /v1/roles`: every role, sorted by name, for any identity. */
  readonly listRoles: () => Promise<ListRolesResponse>;
  /** `GET /v1/roles/:name`, for any identity. A missing role is 404 `role_not_found`. */
  readonly getRole: (name: string) => Promise<RoleResponse>;
  /** `POST /v1/roles`, admin only (else 403). A name a role or identity has, or a reserved one, is 409 `role_exists`. */
  readonly createRole: (request: CreateRoleRequest) => Promise<RoleResponse>;
  /** `PATCH /v1/roles/:name`, admin only: renames it. 404 `role_not_found`, or 409 `role_exists` as for create. */
  readonly renameRole: (name: string, change: RenameRoleRequest) => Promise<RoleResponse>;
  /** `DELETE /v1/roles/:name`, admin only: answers the role as it was. A missing role is 404 `role_not_found`. */
  readonly deleteRole: (name: string) => Promise<RoleResponse>;
  /** `POST /v1/roles/:name/members`, admin only. 404 `role_not_found`, or 404 `identity_not_found`. */
  readonly addRoleMember: (name: string, identity: string) => Promise<RoleResponse>;
  /** `DELETE /v1/roles/:name/members/:identity`, admin only; one not in it is no change. 404 `role_not_found`. */
  readonly removeRoleMember: (name: string, identity: string) => Promise<RoleResponse>;
}
export { channelErrorCodes } from "../channels/index.ts";
