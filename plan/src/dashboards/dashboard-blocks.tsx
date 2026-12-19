import { Array as Arr, pipe } from "effect";
import type { Dashboard } from "./spec.ts";
import { Panel } from "./panel.tsx";
import type { ReactNode } from "react";
import { keyed } from "./keyed.ts";

interface Props {
  readonly dashboard: Dashboard;
}
const arrows = { down: "↓", flat: "→", up: "↑" };
export function DashboardBlocks({ dashboard }: Props): ReactNode {
  const stats = pipe(
    dashboard.blocks,
    Arr.filter((block) => block.type === "stat"),
  );
  const panels = pipe(
    dashboard.blocks,
    Arr.filter((block) => block.type !== "stat"),
  );
  const tiles = pipe(
    keyed({ label: (stat) => stat.label, values: stats }),
    Arr.map(({ value: stat, key: statKey }) => (
      <section key={statKey} className="rounded-md border bg-card p-4">
        <h3 className="text-xs text-muted-foreground">{stat.label}</h3>
        <p className="text-2xl font-semibold tabular-nums">
          {stat.value} <small>{stat.unit}</small>
        </p>
        <p className="text-xs text-muted-foreground">
          {typeof stat.trend === "string" && arrows[stat.trend]} {stat.change}
        </p>
      </section>
    )),
  );
  return (
    <>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11rem),1fr))] gap-3 empty:hidden">{tiles}</div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,25rem),1fr))] gap-3 empty:hidden">
        {pipe(
          keyed({ label: (block) => block.title ?? block.type, values: panels }),
          Arr.map(({ value: block, key: blockKey }) => <Panel key={blockKey} block={block} />),
        )}
      </div>
    </>
  );
}
