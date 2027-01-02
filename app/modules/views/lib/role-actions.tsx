import { Button, ButtonRow } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";
import type { RoleName } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface RoleActionsProps {
  readonly dialogs: RoleDialogs;
  readonly role: RoleName;
}

export function RoleActions(props: RoleActionsProps): ReactNode {
  const { dialogs, role } = props;
  const handleRename = useCallback(() => {
    dialogs.openRename(role);
  }, [dialogs, role]);
  const handleDelete = useCallback(() => {
    dialogs.openDelete(role);
  }, [dialogs, role]);
  return (
    <ButtonRow>
      <Button onClick={handleRename} tone="quiet">
        {textOf("roleActions.rename")}
      </Button>
      <Button onClick={handleDelete} tone="destructive">
        {textOf("roleActions.delete")}
      </Button>
    </ButtonRow>
  );
}
