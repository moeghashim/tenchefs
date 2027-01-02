import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useWebhookCommands } from "./use-board.ts";

export function WebhookCommandsRefusal(): ReactNode {
  const listed = useWebhookCommands();
  if (listed.status !== "failed") {
    return null;
  }
  return (
    <Alert>
      {textOf("webhookCommandsRefusal.couldntListTheWebhookCommands", { code: listed.code, message: listed.message })}
    </Alert>
  );
}
