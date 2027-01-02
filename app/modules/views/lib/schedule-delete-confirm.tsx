import type { ScheduleList, ScheduleListState } from "../../board/index.ts";
import { ConfirmDialog } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { ScheduledMessageId } from "../../scheduled-messages/index.ts";
import { refusalWords } from "./schedule-words.ts";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface ScheduleDeleteConfirmProps {
  readonly deleting: ScheduledMessageId;
  readonly scheduleList: ScheduleList;
  readonly state: ScheduleListState;
}

function errorOf(state: ScheduleListState): string | null {
  if (state.change.status !== "failed") {
    return null;
  }
  return textOf("scheduleDeleteConfirm.failed", { refusal: refusalWords(state.change) });
}

export function ScheduleDeleteConfirm(props: ScheduleDeleteConfirmProps): ReactNode {
  const { deleting, scheduleList, state } = props;
  const handleCancel = scheduleList.cancelDelete;
  const handleConfirm = useCallback(() => {
    scheduleList.change(deleting, "remove");
  }, [deleting, scheduleList]);
  return (
    <ConfirmDialog
      body={textOf("scheduleDeleteConfirm.body")}
      confirm={textOf("scheduleDeleteConfirm.confirm")}
      destructive
      error={errorOf(state)}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      open
      pending={state.change.status === "changing"}
      returnTo={null}
      title={textOf("scheduleDeleteConfirm.title")}
    />
  );
}
