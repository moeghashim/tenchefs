import type { AgentCreation } from "../../composer/index.ts";
import { CreateRoleButton } from "./create-role-button.tsx";
import { MembersHeader } from "./members-header.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";
import { counted } from "./counted.ts";
import { useIsAdmin } from "./use-is-admin.ts";

const TEXT = { role: "role", roles: "roles" } as const;

interface RolesHeaderProps {
  readonly count: number;
  readonly creation: AgentCreation;
  readonly dialogs: RoleDialogs;
}

export function RolesHeader(props: RolesHeaderProps): ReactNode {
  const admin = useIsAdmin();
  return (
    <MembersHeader
      creation={props.creation}
      description={counted({ count: props.count, many: TEXT.roles, one: TEXT.role })}
      tab="roles"
    >
      {admin && <CreateRoleButton dialogs={props.dialogs} />}
    </MembersHeader>
  );
}
