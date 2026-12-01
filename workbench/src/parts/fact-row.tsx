import type { Fact } from "../sample.ts";
import type { ReactNode } from "react";

interface FactRowProps {
  readonly fact: Fact;
  readonly mono?: boolean;
}

function valueLook(mono: boolean): string {
  if (mono) {
    return "text-right font-mono text-sm";
  }
  return "text-right";
}

export function FactRow(props: FactRowProps): ReactNode {
  return (
    <div className="flex items-baseline justify-between gap-6">
      <span className="text-muted-foreground">{props.fact.label}</span>
      <span className={valueLook(props.mono === true)}>{props.fact.value}</span>
    </div>
  );
}
