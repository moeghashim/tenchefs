import { Array as Arr, Effect, Order, Predicate } from "effect";
import type { MemberAdded, NameTaken, RolesSection } from "./roles.ts";
import type { Role, RoleName } from "../../../roles/index.ts";
import { isRoleName, reservedRoleName } from "../../../roles/index.ts";
import type { Fails } from "./errors.ts";
import type { FindIdentity } from "./identity-row.ts";
import type { IdentitiesSection } from "./identities.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { MemoryState } from "./memory-state.ts";
import { isIdentityName } from "../../../identities/index.ts";

type CreateIdentity = IdentitiesSection["createIdentity"];

interface MemoryRolesOptions {
  readonly state: MemoryState;
  readonly findIdentity: FindIdentity;
}

interface MemoryRolesSection extends RolesSection {
  readonly guardCreate: (create: CreateIdentity) => CreateIdentity;
  readonly forgetMember: (identity: IdentityName) => Effect.Effect<void>;
}

interface RoleStore {
  readonly roles: ReadonlyMap<RoleName, Role>;
  readonly open: <Value>(work: () => Value) => Fails<Value>;
  readonly changing: <Value>(name: RoleName, change: (role: Role) => Value) => Fails<Value | undefined>;
  readonly stored: (role: Role) => Role;
  readonly dropRole: (name: RoleName) => void;
  readonly nameInUse: (name: string) => boolean;
  readonly takesName: (name: string) => boolean;
  readonly hasIdentity: (name: string) => boolean;
}

type RoleChanges = Pick<
  MemoryRolesSection,
  "addRoleMember" | "deleteRole" | "forgetMember" | "removeRoleMember" | "renameRole"
>;

const byName: Order.Order<Role> = Order.mapInput(Order.String, (role: Role) => role.name);

function withMembers(role: Role, members: readonly IdentityName[]): Role {
  return { ...role, members: Arr.sort(Arr.dedupe(members), Order.String) };
}

function dropped(role: Role, identity: IdentityName): Role {
  return withMembers(
    role,
    Arr.filter(role.members, (member) => member !== identity),
  );
}

function without(role: Role, identity: IdentityName): Role {
  const kept = dropped(role, identity);
  if (kept.createdBy !== identity) {
    return kept;
  }
  return { ...kept, createdBy: null };
}

function namesWith(roles: ReadonlyMap<RoleName, Role>, identity: IdentityName): readonly RoleName[] {
  const holding = Arr.filter([...roles.values()], (role) => role.members.includes(identity));
  return Arr.sort(
    Arr.map(holding, (role) => role.name),
    Order.String,
  );
}

function roleStore({ findIdentity, state }: MemoryRolesOptions): RoleStore {
  const roles = new Map<RoleName, Role>();
  function open<Value>(work: () => Value): Fails<Value> {
    return Effect.andThen(state.ensureOpen, Effect.sync(work));
  }
  function takesName(name: string): boolean {
    return name === reservedRoleName || (isRoleName(name) && roles.has(name));
  }
  function hasIdentity(name: string): boolean {
    return isIdentityName(name) && Predicate.isNotUndefined(findIdentity(name));
  }
  return {
    changing: (name, change) =>
      open(() => {
        const found = roles.get(name);
        if (Predicate.isUndefined(found)) {
          return found;
        }
        return change(found);
      }),
    dropRole: (name) => {
      roles.delete(name);
    },
    hasIdentity,
    nameInUse: (name) => takesName(name) || hasIdentity(name),
    open,
    roles,
    stored: (role) => {
      roles.set(role.name, role);
      return role;
    },
    takesName,
  };
}

function roleChanges(store: RoleStore): RoleChanges {
  return {
    addRoleMember: (name, identity) =>
      store.changing(name, (role): MemberAdded => {
        if (!store.hasIdentity(identity)) {
          return "identity_not_found";
        }
        return store.stored(withMembers(role, [...role.members, identity]));
      }),
    deleteRole: (name) =>
      store.changing(name, (role) => {
        store.dropRole(name);
        return role;
      }),
    forgetMember: (identity) =>
      Effect.sync(() => {
        for (const role of store.roles.values()) {
          store.stored(without(role, identity));
        }
      }),
    removeRoleMember: (name, identity) => store.changing(name, (role) => store.stored(dropped(role, identity))),
    renameRole: (name, to) =>
      store.changing(name, (role): Role | NameTaken => {
        if (to === name) {
          return role;
        }
        if (store.nameInUse(to)) {
          return "name_taken";
        }
        store.dropRole(name);
        return store.stored({ ...role, name: to });
      }),
  };
}

function memoryRoles(options: MemoryRolesOptions): MemoryRolesSection {
  const store = roleStore(options);
  return {
    ...roleChanges(store),
    createRole: (role) =>
      store.open(() => {
        if (store.nameInUse(role.name)) {
          return "name_taken";
        }
        store.stored({ ...role, members: [] });
        return "created";
      }),
    findRole: (name) => store.open(() => store.roles.get(name)),
    guardCreate: (create) => (identity, hash) =>
      Effect.suspend(() => {
        if (store.takesName(identity.name)) {
          return Effect.succeed("name_taken" as const);
        }
        return create(identity, hash);
      }),
    listRoles: store.open(() => Arr.sort([...store.roles.values()], byName)),
    listRolesOf: (identity) => store.open(() => namesWith(store.roles, identity)),
  };
}

export { memoryRoles };
