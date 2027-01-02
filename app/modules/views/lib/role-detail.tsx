import type { ComponentProps, ReactNode } from "react";
import { DetailArea } from "../../design-system/layout.tsx";
import type { Identities } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { RoleEditing } from "../../board/index.ts";
import { RoleHead } from "./role-head.tsx";
import { RoleShown } from "./role-shown.tsx";
import type { Route } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { useRoleMembers } from "./use-role-members.ts";

interface RoleDetailProps {
  readonly editing: RoleEditing;
  readonly identities: Identities;
  readonly keymap: ComponentProps<typeof RoleShown>["keymap"];
  readonly me: IdentityName;
  readonly name: string;
  readonly route: Route;
}

export function RoleDetail(props: RoleDetailProps): ReactNode {
  const { editing, identities, me, name } = props;
  const { everyone, shown } = useRoleMembers({ identities, me, name });
  if (shown === null) {
    return (
      <DetailArea label={textOf("regions.role")}>
        <RoleHead detail={null} dialogs={editing.dialogs} editable={null} name={name} />
      </DetailArea>
    );
  }
  return (
    <RoleShown
      editing={editing}
      everyone={everyone}
      keymap={props.keymap}
      label={textOf("regions.role")}
      name={name}
      route={props.route}
      shown={shown}
    />
  );
}
