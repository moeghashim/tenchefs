import type { CookoutClient, IdentityName, RoleName } from "../../sdk/index.ts";
import type { Part } from "./slice.ts";
import type { Roles } from "./roles-slice.ts";

type RoleCallsClient = Pick<
  CookoutClient,
  "addRoleMember" | "createRole" | "deleteRole" | "removeRoleMember" | "renameRole"
>;

interface RoleCalls {
  readonly create: (name: string) => Promise<RoleName>;
  readonly rename: (name: RoleName, to: string) => Promise<RoleName>;
  readonly delete: (name: RoleName) => Promise<void>;
  readonly addMember: (name: RoleName, identity: IdentityName) => Promise<void>;
  readonly removeMember: (name: RoleName, identity: IdentityName) => Promise<void>;
}

interface RoleCallsOptions {
  readonly client: RoleCallsClient;
  readonly roles: Pick<Part<Roles>, "apply">;
}

function createRoleCalls({ client, roles }: RoleCallsOptions): RoleCalls {
  return {
    addMember: async (name, identity) => {
      const { role } = await client.addRoleMember(name, identity);
      roles.apply({ role, type: "role" });
    },
    create: async (name) => {
      const { role } = await client.createRole({ name });
      roles.apply({ role, type: "role" });
      return role.name;
    },
    delete: async (name) => {
      const { role } = await client.deleteRole(name);
      roles.apply({ role, type: "role-deleted" });
    },
    removeMember: async (name, identity) => {
      const { role } = await client.removeRoleMember(name, identity);
      roles.apply({ role, type: "role" });
    },
    rename: async (name, to) => {
      const { role } = await client.renameRole(name, { name: to });
      roles.apply({ renamedFrom: name, role, type: "role" });
      return role.name;
    },
  };
}

export { type RoleCalls, type RoleCallsClient, createRoleCalls };
