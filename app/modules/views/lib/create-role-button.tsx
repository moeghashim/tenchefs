import { Button } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { RoleDialogs } from "../../board/index.ts";

const TEXT = { create: "Create a role" } as const;

interface CreateRoleButtonProps {
  readonly dialogs: RoleDialogs;
}

export function CreateRoleButton(props: CreateRoleButtonProps): ReactNode {
  const handleOpen = props.dialogs.openCreate;
  return <Button onClick={handleOpen}>{TEXT.create}</Button>;
}
