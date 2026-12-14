import type { Identity, IdentityName, RoleName } from "../../sdk/index.ts";
import { AddMemberBox } from "./add-member-box.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { ReactNode } from "react";
import type { RoleEditing } from "../../board/index.ts";
import { useMemo } from "react";

interface RoleAddMemberProps {
  readonly editable: RoleName | null;
  readonly editing: RoleEditing;
  readonly everyone: readonly Identity[];
  readonly keymap: Keymap;
  readonly members: readonly Identity[];
}

export function RoleAddMember(props: RoleAddMemberProps): ReactNode {
  const { editable, members } = props;
  const names = useMemo((): readonly IdentityName[] => members.map((member) => member.name), [members]);
  if (editable === null) {
    return null;
  }
  return (
    <AddMemberBox
      memberBox={props.editing.memberBox}
      everyone={props.everyone}
      keymap={props.keymap}
      members={names}
      role={editable}
    />
  );
}
