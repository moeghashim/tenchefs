import type { ReactNode } from "react";

interface ColumnHeadProps {
  readonly title: string;
  readonly hint: string;
  readonly count: number;
}

export function ColumnHead(props: ColumnHeadProps): ReactNode {
  return (
    <header className="flex flex-col gap-1 px-1">
      <h2 className="flex items-baseline justify-between font-semibold">
        {props.title}
        <span className="text-sm font-normal text-muted-foreground">{props.count}</span>
      </h2>
      <p className="text-xs text-muted-foreground">{props.hint}</p>
    </header>
  );
}
