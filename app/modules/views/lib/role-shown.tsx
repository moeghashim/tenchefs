import type { ComponentProps, ReactNode } from "react";
import { DetailArea, ListSection } from "../../design-system/layout.tsx";
import type { Identity } from "../../sdk/index.ts";
import { RoleAddMember } from "./role-add-member.tsx";
import type { RoleEditing } from "../../board/index.ts";
import { RoleHead } from "./role-head.tsx";
import { RoleMemberList } from "./role-member-list.tsx";
import type { Route } from "../../paths/index.ts";
import type { Shown } from "./use-role-members.ts";
import { textOf } from "../../text/index.ts";

interface RoleShownProps {
  readonly editing: RoleEditing;
  readonly everyone: readonly Identity[];
  readonly keymap: ComponentProps<typeof RoleAddMember>["keymap"];
  readonly label: string;
  readonly name: string;
  readonly route: Route;
  readonly shown: Shown;
}

export function RoleShown(props: RoleShownProps): ReactNode {
  const { editing, shown } = props;
  const { editable } = shown;
  return (
    <DetailArea label={props.label}>
      <RoleHead detail={shown.detail} dialogs={editing.dialogs} editable={editable} name={props.name} />
      <RoleAddMember
        editable={editable}
        editing={editing}
        everyone={props.everyone}
        keymap={props.keymap}
        members={shown.members}
      />
      <ListSection label={textOf("roleShown.members")}>
        <RoleMemberList editable={editable} memberBox={editing.memberBox} members={shown.members} route={props.route} />
      </ListSection>
    </DetailArea>
  );
}
