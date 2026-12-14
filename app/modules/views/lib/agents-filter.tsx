import { useCallback, useMemo } from "react";
import type { AgentsShown } from "../../layout/index.ts";
import { ChoiceGroup } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";

const TEXT = { agents: "Agents shown" } as const;

const CHOICES = [
  { label: "All", shown: "all" },
  { label: "Mine", shown: "mine" },
] as const;

interface AgentsFilterProps {
  readonly counts: Readonly<Record<AgentsShown, number>>;
  readonly onShow: (shown: AgentsShown) => void;
  readonly value: AgentsShown;
}

function shownOf(value: string): readonly AgentsShown[] {
  return CHOICES.filter((each) => each.shown === value).map((each) => each.shown);
}

export function AgentsFilter(props: AgentsFilterProps): ReactNode {
  const { counts, onShow } = props;
  const choices = useMemo(
    () => CHOICES.map((each) => ({ label: `${each.label} ${String(counts[each.shown])}`, value: each.shown })),
    [counts],
  );
  const handleChoose = useCallback(
    (value: string) => {
      for (const shown of shownOf(value)) {
        onShow(shown);
      }
    },
    [onShow],
  );
  return <ChoiceGroup choices={choices} label={TEXT.agents} onChoose={handleChoose} value={props.value} />;
}
