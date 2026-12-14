import { useMemo, useSyncExternalStore } from "react";
import type { Identities } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import { Pane } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { RoleDialogs } from "./role-dialogs.tsx";
import type { RoleEditing } from "../../board/index.ts";
import { RoleList } from "./role-list.tsx";
import { RolesHeader } from "./roles-header.tsx";
import { roleRowsOf } from "./role-rows.ts";
import { useRoles } from "./use-roles.ts";

interface RolesPaneProps {
  readonly identities: Identities;
  readonly me: IdentityName;
  readonly children?: ReactNode;
  readonly roleEditing: RoleEditing;
}

export function RolesPane(props: RolesPaneProps): ReactNode {
  const { identities, me, roleEditing } = props;
  const everyone = useSyncExternalStore(identities.subscribe, identities.snapshot);
  const roles = useRoles();
  const rows = useMemo(() => roleRowsOf({ everyone, me, roles }), [everyone, me, roles]);
  return (
    <Pane>
      <RolesHeader count={rows.length} creation={identities.creation} dialogs={roleEditing.dialogs} />
      {props.children ?? <RoleList rows={rows} />}
      <RoleDialogs dialogs={roleEditing.dialogs} />
    </Pane>
  );
}
