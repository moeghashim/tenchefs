import type { ReactNode } from "react";

interface FrameProps {
  readonly children: ReactNode;
  readonly label?: string;
}

export function Frame(props: FrameProps): ReactNode {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      {typeof props.label === "string" && <h2 className="text-sm text-muted-foreground">{props.label}</h2>}
      {props.children}
    </section>
  );
}
