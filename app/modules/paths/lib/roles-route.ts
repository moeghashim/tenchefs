import type { RoleName } from "../../sdk/index.ts";
import { isRoleName } from "../../roles/index.ts";

type RolesRoute = { readonly name: "roles" } | { readonly name: "role"; readonly role: RoleName };

const ROLES = /^#\/roles$/u;
const ROLE = /^#\/roles\/(?<role>[^/]+)$/u;
const MISSING = { name: "missing" } as const;

function roleRoute(role: string): RolesRoute | typeof MISSING {
  if (!isRoleName(role)) {
    return MISSING;
  }
  return { name: "role", role };
}

function rolesMatch(hash: string): RolesRoute | typeof MISSING | false {
  if (ROLES.test(hash)) {
    return { name: "roles" };
  }
  return ROLE.test(hash) && roleRoute(hash.replace(ROLE, "$<role>"));
}

function rolesHref(route: RolesRoute): string {
  if (route.name === "roles") {
    return "#/roles";
  }
  return `#/roles/${route.role}`;
}

export { type RolesRoute, rolesHref, rolesMatch };
