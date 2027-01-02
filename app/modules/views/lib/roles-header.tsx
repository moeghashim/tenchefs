import type { AgentCreation } from "../../composer/index.ts";
import { CreateRoleButton } from "./create-role-button.tsx";
import { MembersHeader } from "./members-header.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";
import { countedText } from "../../text/index.ts";
import { useIsAdmin } from "./use-is-admin.ts";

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
      description={countedText({ count: props.count, key: "rolesHeader.roles" })}
      tab="roles"
    >
      {admin && <CreateRoleButton dialogs={props.dialogs} />}
    </MembersHeader>
  );
}
