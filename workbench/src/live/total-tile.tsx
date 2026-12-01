import type { ReactNode } from "react";
import type { Total } from "../sample-system.ts";

interface TotalTileProps {
  readonly total: Total;
}

export function TotalTile(props: TotalTileProps): ReactNode {
  const { total } = props;
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-border bg-card p-5">
      <h2 className="text-sm text-muted-foreground">{total.label}</h2>
      <p className="text-4xl font-semibold tabular-nums">{total.value}</p>
      <p className="text-sm text-muted-foreground">{total.note}</p>
    </section>
  );
}
