import type { RoleDialogs as Dialogs } from "../../board/index.ts";
import type { ReactNode } from "react";
import { RoleDeleteConfirm } from "./role-delete-confirm.tsx";
import { RoleNameDialog } from "./role-name-dialog.tsx";
import { useSyncExternalStore } from "react";

interface RoleDialogsProps {
  readonly dialogs: Dialogs;
}

export function RoleDialogs(props: RoleDialogsProps): ReactNode {
  const { dialogs } = props;
  const { dialog, sending } = useSyncExternalStore(dialogs.subscribe, dialogs.snapshot);
  if (dialog.kind === "delete") {
    return <RoleDeleteConfirm dialogs={dialogs} role={dialog.role} sending={sending} />;
  }
  if (dialog.kind === "closed") {
    return null;
  }
  return <RoleNameDialog dialog={dialog} dialogs={dialogs} sending={sending} />;
}
