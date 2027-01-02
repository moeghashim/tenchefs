import { ButtonRow } from "../../design-system/controls.tsx";
import type { Nudge } from "../../sdk/index.ts";
import { NudgeRow } from "./nudge-row.tsx";
import type { Nudges } from "../../unread/index.ts";
import type { ReactNode } from "react";
import { RowButton } from "../../design-system/feed.tsx";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface UnreadNudgeRowProps {
  readonly nudge: Nudge;
  readonly nudges: Pick<Nudges, "close" | "markRead" | "snooze">;
}

export function UnreadNudgeRow(props: UnreadNudgeRowProps): ReactNode {
  const { nudge, nudges } = props;
  const handleClose = useCallback(() => {
    nudges.close(nudge);
  }, [nudges, nudge]);
  const handleMarkRead = useCallback(() => {
    nudges.markRead(nudge.id);
  }, [nudges, nudge]);
  const handleSnooze = useCallback(() => {
    nudges.snooze(nudge.id);
  }, [nudges, nudge]);
  return (
    <NudgeRow nudge={nudge} unread>
      <ButtonRow>
        <RowButton onClick={handleClose}>{textOf("unreadNudgeRow.close")}</RowButton>
        <RowButton onClick={handleSnooze}>{textOf("unreadNudgeRow.snooze")}</RowButton>
        <RowButton onClick={handleMarkRead}>{textOf("unreadNudgeRow.markRead")}</RowButton>
      </ButtonRow>
    </NudgeRow>
  );
}
