import { Button, ButtonRow } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";
import type { RoleName } from "../../sdk/index.ts";
import { useCallback } from "react";

const TEXT = { delete: "Delete", rename: "Rename" } as const;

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
        {TEXT.rename}
      </Button>
      <Button onClick={handleDelete} tone="destructive">
        {TEXT.delete}
      </Button>
    </ButtonRow>
  );
}
