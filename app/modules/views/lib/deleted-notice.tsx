import { useBoardStore, useDeletedChannelNotice } from "./use-board.ts";
import { Button } from "../../design-system/controls.tsx";
import { Notice } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function DeletedNotice(): ReactNode {
  const notice = useDeletedChannelNotice();
  const handleDismiss = useBoardStore().dismissNotice;
  if (notice === null) {
    return null;
  }
  return (
    <Notice>
      <span>{textOf("deletedNotice.deleted", { channel: notice })}</span>
      <Button onClick={handleDismiss}>{textOf("deletedNotice.dismiss")}</Button>
    </Notice>
  );
}
