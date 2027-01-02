import { ChoiceGroup, InputField } from "../../design-system/controls.tsx";
import type { ComponentProps, ReactNode } from "react";
import type { ScheduleKind, Scheduling, SchedulingSnapshot } from "../../board/index.ts";
import { useCallback, useMemo } from "react";
import { textOf } from "../../text/index.ts";

const KINDS = [
  { label: "scheduleTiming.once", value: "once" },
  { label: "scheduleTiming.recurring", value: "recurring" },
] as const;

interface ScheduleTimingProps {
  readonly scheduling: Scheduling;
  readonly state: SchedulingSnapshot;
}

function kindOf(value: string): ScheduleKind {
  if (value === "recurring") {
    return "recurring";
  }
  return "once";
}

interface ScheduleKindChoiceParts {
  readonly kinds: ComponentProps<typeof ChoiceGroup>["choices"];
  readonly choose: (value: string) => void;
}

function useKindChoice(scheduling: Scheduling): ScheduleKindChoiceParts {
  const kinds = useMemo(() => KINDS.map(({ label, value }) => ({ label: textOf(label), value })), []);
  const choose = useCallback(
    (value: string) => {
      scheduling.chooseKind(kindOf(value));
    },
    [scheduling],
  );
  return { choose, kinds };
}

export function ScheduleTiming(props: ScheduleTimingProps): ReactNode {
  const { scheduling, state } = props;
  const { editCron: handleEditCron, editDate: handleEditDate, editTime: handleEditTime } = scheduling;
  const { choose: handleChoose, kinds } = useKindChoice(scheduling);
  return (
    <>
      <ChoiceGroup choices={kinds} label={textOf("scheduleTiming.kind")} onChoose={handleChoose} value={state.kind} />
      {state.kind === "recurring" && (
        <InputField
          error={null}
          help={textOf("scheduleTiming.cronHelp")}
          kind="text"
          label={textOf("scheduleTiming.cron")}
          onEdit={handleEditCron}
          required
          value={state.cron}
        />
      )}
      {state.kind === "once" && (
        <InputField
          error={null}
          help={null}
          kind="date"
          label={textOf("scheduleTiming.date")}
          onEdit={handleEditDate}
          required
          value={state.date}
        />
      )}
      {state.kind === "once" && (
        <InputField
          error={null}
          help={null}
          kind="time"
          label={textOf("scheduleTiming.time")}
          onEdit={handleEditTime}
          required
          value={state.time}
        />
      )}
    </>
  );
}
