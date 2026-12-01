import type { ReactNode } from "react";

interface BoxTitleProps {
  readonly title: string;
  readonly status: string;
}

export function BoxTitle(props: BoxTitleProps): ReactNode {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="font-semibold">{props.title}</h2>
      <span className="font-mono text-sm text-muted-foreground">{props.status}</span>
    </div>
  );
}
