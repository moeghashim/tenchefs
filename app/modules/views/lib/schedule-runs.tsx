import { FieldNote } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { ScheduleRunList } from "./schedule-run-list.tsx";
import type { SchedulingSnapshot } from "../../board/index.ts";
import { refusalWords } from "./schedule-words.ts";
import { textOf } from "../../text/index.ts";

interface ScheduleRunsProps {
  readonly state: SchedulingSnapshot;
}

function waitingWords(state: SchedulingSnapshot): string {
  if (state.kind === "once") {
    return textOf("scheduleRuns.once");
  }
  return textOf("scheduleRuns.recurring");
}

export function ScheduleRuns(props: ScheduleRunsProps): ReactNode {
  const { state } = props;
  const { preview } = state;
  if (preview.status === "shown") {
    return <ScheduleRunList label={textOf("scheduleRuns.label")} runs={preview.runs} timeZone={state.timeZone} />;
  }
  if (preview.status === "refused") {
    return <FieldNote refused>{refusalWords(preview)}</FieldNote>;
  }
  if (preview.status === "checking") {
    return <FieldNote refused={false}>{textOf("scheduleRuns.checking")}</FieldNote>;
  }
  return <FieldNote refused={false}>{waitingWords(state)}</FieldNote>;
}
