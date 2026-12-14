import type { IdentityName, Role, RoleName } from "../../sdk/index.ts";
import { useMemo, useSyncExternalStore } from "react";
import { roleList } from "../../board/index.ts";
import { useBoardStore } from "./use-board.ts";

interface Membership {
  readonly roles: readonly Role[];
  readonly name: IdentityName;
}

function roleNamesOf({ name, roles }: Membership): readonly RoleName[] {
  return roles.filter((role) => role.members.includes(name)).map((role) => role.name);
}

function useRoles(): readonly Role[] {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("roles"), () => roleList(store.snapshot()));
}

function useRoleNamesOf(name: IdentityName): readonly RoleName[] {
  const roles = useRoles();
  return useMemo(() => roleNamesOf({ name, roles }), [roles, name]);
}

export { roleNamesOf, useRoleNamesOf, useRoles };
