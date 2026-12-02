import type { ReactNode } from "react";

interface ColumnHeadProps {
  readonly count: number;
  readonly hint: string;
  readonly title: string;
}

export function ColumnHead(props: ColumnHeadProps): ReactNode {
  return (
    <header className="flex items-baseline justify-between gap-2 px-1" title={props.hint}>
      <h2 className="text-[13px] font-semibold">{props.title}</h2>
      <span className="text-xs text-muted-foreground tabular-nums">{props.count}</span>
    </header>
  );
}
