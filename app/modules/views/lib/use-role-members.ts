import type { Identity, IdentityName, RoleName } from "../../sdk/index.ts";
import { isRoleName, reservedRoleName } from "../../roles/index.ts";
import { useMemo, useSyncExternalStore } from "react";
import type { Identities } from "../../composer/index.ts";
import { roleDetailOf } from "./role-detail-line.ts";
import { roleRowsOf } from "./role-rows.ts";
import { useIsAdmin } from "./use-is-admin.ts";
import { useRoles } from "./use-roles.ts";

interface RoleShown {
  readonly identities: Identities;
  readonly me: IdentityName;
  readonly name: string;
}

interface Shown {
  readonly members: readonly Identity[];
  readonly detail: string;
  readonly editable: RoleName | null;
}

interface RoleMembers {
  readonly everyone: readonly Identity[];
  readonly shown: Shown | null;
}

function editableOf(admin: boolean, name: string): RoleName | null {
  if (!admin || name === reservedRoleName || !isRoleName(name)) {
    return null;
  }
  return name;
}

function useRoleMembers({ identities, me, name }: RoleShown): RoleMembers {
  const everyone = useSyncExternalStore(identities.subscribe, identities.snapshot);
  const roles = useRoles();
  const admin = useIsAdmin();
  return useMemo(() => {
    const row = roleRowsOf({ everyone, me, roles }).find((each) => each.name === name) ?? null;
    if (row === null) {
      return { everyone, shown: null };
    }
    const members = everyone.filter((identity) => row.memberNames.includes(identity.name));
    const role = roles.find((each) => each.name === name) ?? null;
    return { everyone, shown: { detail: roleDetailOf({ role, row }), editable: editableOf(admin, name), members } };
  }, [admin, everyone, me, roles, name]);
}

export { type Shown, useRoleMembers };
