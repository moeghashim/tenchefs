import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";
import type { Step } from "../sample.ts";
import { Tag } from "../parts/tag.tsx";

interface LoopRowProps {
  readonly step: Step;
}

export function LoopRow(props: LoopRowProps): ReactNode {
  const { step } = props;
  return (
    <li className="flex items-center gap-3">
      <StateMark state={step.state} />
      <span className="w-4 text-muted-foreground">{step.number}</span>
      <span className="flex-1">{step.name}</span>
      <Tag text={step.decider} />
    </li>
  );
}
