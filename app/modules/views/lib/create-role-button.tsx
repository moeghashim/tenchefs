import { Button } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

interface CreateRoleButtonProps {
  readonly dialogs: RoleDialogs;
}

export function CreateRoleButton(props: CreateRoleButtonProps): ReactNode {
  const handleOpen = props.dialogs.openCreate;
  return <Button onClick={handleOpen}>{textOf("createRoleButton.create")}</Button>;
}
