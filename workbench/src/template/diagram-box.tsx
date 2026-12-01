import type { BuildState } from "../sample.ts";
import type { ReactNode } from "react";
import { StateMark } from "../parts/state-mark.tsx";

interface DiagramBoxProps {
  readonly title: string;
  readonly text?: string;
  readonly active: boolean;
  readonly state?: BuildState;
  readonly note?: string;
  readonly children?: ReactNode;
}

function lookOf(active: boolean): string {
  if (active) {
    return "flex flex-col gap-2 rounded-lg border border-foreground bg-card p-5";
  }
  return "flex flex-col gap-2 rounded-lg border border-border bg-card p-5";
}

export function DiagramBox(props: DiagramBoxProps): ReactNode {
  return (
    <section className={lookOf(props.active)}>
      <h3 className="flex items-center gap-3 font-semibold">
        {typeof props.state === "string" && <StateMark state={props.state} />}
        {props.title}
      </h3>
      {typeof props.text === "string" && <p className="text-muted-foreground">{props.text}</p>}
      {typeof props.note === "string" && <p className="font-mono text-sm text-muted-foreground">{props.note}</p>}
      {props.children}
    </section>
  );
}
