import type { ReactNode } from "react";
import { WalkButtons } from "./walk-buttons.tsx";
import type { WalkStep } from "../sample-system.ts";

interface RequestWalkProps {
  readonly step: WalkStep;
  readonly number: number;
  readonly total: number;
  readonly onBack: () => void;
  readonly onNext: () => void;
}

const TEXT = {
  hint: "The boxes with a white border take part in this step.",
  title: (number: number, total: number): string => `One request, step ${number} of ${total}`,
} as const;

const FIRST = 1;

export function RequestWalk(props: RequestWalkProps): ReactNode {
  const { number, step, total } = props;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-6">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className="font-semibold">{TEXT.title(number, total)}</h2>
        <span className="font-mono text-sm text-muted-foreground">{step.route}</span>
        <WalkButtons atEnd={number === total} atStart={number === FIRST} onBack={props.onBack} onNext={props.onNext} />
      </div>
      <p className="text-lg">{step.text}</p>
      <p className="text-sm text-muted-foreground">{TEXT.hint}</p>
    </section>
  );
}
