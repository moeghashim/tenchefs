import type { ReactNode } from "react";
import type { Step } from "../sample.ts";
import { StepDetailItems } from "./step-detail-items.tsx";
import { stepDetails } from "../sample.ts";

interface StepDetailBoxProps {
  readonly step: Step;
}

const TEXT = {
  ask: "Ask Builder to change this step",
  notYet: "Not built yet. Its detail shows here once Builder starts on it.",
} as const;

export function StepDetailBox(props: StepDetailBoxProps): ReactNode {
  const { step } = props;
  const detail = stepDetails[step.number];
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-border bg-card p-5">
      <h2 className="font-semibold">{`${step.number} · ${step.name}`}</h2>
      {typeof detail === "object" && <StepDetailItems detail={detail} />}
      {typeof detail !== "object" && <p className="text-muted-foreground">{TEXT.notYet}</p>}
      <a
        className="rounded-lg border border-border px-5 py-3 text-center font-medium hover:bg-accent"
        href="#/channels/petra"
      >
        {TEXT.ask}
      </a>
    </section>
  );
}
