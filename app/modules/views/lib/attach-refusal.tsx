import { Alert } from "../../design-system/content.tsx";
import type { PendingAttachments } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface AttachRefusalProps {
  readonly attachments: PendingAttachments;
}

export function AttachRefusal(props: AttachRefusalProps): ReactNode {
  const { attachments } = props;
  const { refusal } = useSyncExternalStore(attachments.subscribe, attachments.snapshot);
  if (refusal === null) {
    return null;
  }
  return (
    <Alert>
      {textOf("attachRefusal.couldntAttach", { code: refusal.code, message: refusal.message, name: refusal.name })}
    </Alert>
  );
}
