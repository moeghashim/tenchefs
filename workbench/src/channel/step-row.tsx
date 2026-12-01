import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";
import type { Step } from "../sample.ts";
import { useCallback } from "react";

interface StepRowProps {
  readonly step: Step;
  readonly chosen: boolean;
  readonly onChoose: (step: number) => void;
}

function lookOf(chosen: boolean): string {
  if (chosen) {
    return "flex w-full items-center gap-3 rounded-lg bg-accent px-4 py-3 text-left";
  }
  return "flex w-full items-center gap-3 rounded-lg px-4 py-3 text-left hover:bg-accent";
}

export function StepRow(props: StepRowProps): ReactNode {
  const { onChoose, step } = props;
  const handleClick = useCallback(() => {
    onChoose(step.number);
  }, [onChoose, step.number]);
  return (
    <button aria-pressed={props.chosen} className={lookOf(props.chosen)} onClick={handleClick} type="button">
      <StateMark state={step.state} />
      <span className="w-4 text-muted-foreground">{step.number}</span>
      <span className="flex-1">{step.name}</span>
      <span className="font-mono text-sm text-muted-foreground">{step.decider}</span>
    </button>
  );
}
