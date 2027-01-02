import type { AgentCreation } from "../../composer/index.ts";
import { Button } from "../../design-system/controls.tsx";
import { CreateAgentDialog } from "./create-agent-dialog.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface CreateAgentButtonProps {
  readonly creation: AgentCreation;
}

export function CreateAgentButton(props: CreateAgentButtonProps): ReactNode {
  const { creation } = props;
  const handleOpen = creation.open;
  return (
    <>
      <Button onClick={handleOpen}>{textOf("createAgentButton.create")}</Button>
      <CreateAgentDialog creation={creation} />
    </>
  );
}
