import type { CookoutClient, CookoutEvent, IdentityName, Role, RoleEvent, RoleName } from "../../sdk/index.ts";
import type { Slice } from "./slice.ts";

type Roles = readonly Role[];

type RolesClient = Pick<CookoutClient, "listRoles">;

const NO_ROLES: Roles = [];

function sorted(roles: Roles): Roles {
  return roles.toSorted((first, second) => first.name.localeCompare(second.name));
}

function without(roles: Roles, name: RoleName): Roles {
  return roles.filter((role) => role.name !== name);
}

function heldSame(roles: Roles, role: Role): boolean {
  const held = roles.find((each) => each.name === role.name) ?? null;
  return held !== null && JSON.stringify(held) === JSON.stringify(role);
}

function withRole(roles: Roles, event: RoleEvent): Roles {
  const { role } = event;
  const renamedFrom = event.renamedFrom ?? null;
  if (renamedFrom === null && heldSame(roles, role)) {
    return roles;
  }
  return sorted([...without(without(roles, role.name), renamedFrom ?? role.name), role]);
}

function deleted(roles: Roles, name: RoleName): Roles {
  if (!roles.some((role) => role.name === name)) {
    return roles;
  }
  return without(roles, name);
}

function creatorAfter(role: Role, name: IdentityName): IdentityName | null {
  if (role.createdBy === name) {
    return null;
  }
  return role.createdBy;
}

function withoutIdentity(role: Role, name: IdentityName): Role {
  return { ...role, createdBy: creatorAfter(role, name), members: role.members.filter((member) => member !== name) };
}

function identityLeft(roles: Roles, name: IdentityName): Roles {
  if (!roles.some((role) => role.createdBy === name || role.members.includes(name))) {
    return roles;
  }
  return roles.map((role) => withoutIdentity(role, name));
}

function applied(roles: Roles, event: CookoutEvent): Roles {
  if (event.type === "role") {
    return withRole(roles, event);
  }
  if (event.type === "role-deleted") {
    return deleted(roles, event.role.name);
  }
  if (event.type === "identity-deleted") {
    return identityLeft(roles, event.identity.name);
  }
  return roles;
}

const rolesSlice: Slice<Roles, RolesClient> = {
  apply: applied,
  empty: NO_ROLES,
  read: async (client) => {
    const loaded = await client.listRoles();
    return sorted(loaded.roles);
  },
};

export { type Roles, type RolesClient, rolesSlice };
