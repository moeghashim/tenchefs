import { Alert } from "../../design-system/content.tsx";
import type { MarkAllState } from "../../unread/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface MarkAllFailedProps {
  readonly markAll: MarkAllState;
}

export function MarkAllFailed(props: MarkAllFailedProps): ReactNode {
  const { markAll } = props;
  if (markAll.status !== "failed") {
    return null;
  }
  return (
    <Alert>{textOf("markAllFailed.couldntMarkAllAsRead", { code: markAll.code, message: markAll.message })}</Alert>
  );
}
