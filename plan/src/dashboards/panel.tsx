import type { Block } from "./spec.ts";
import { Chart } from "./chart.tsx";
import type { ReactNode } from "react";
import { Table } from "./table.tsx";
import { Tasks } from "./tasks.tsx";

interface Props {
  readonly block: Exclude<Block, { readonly type: "stat" }>;
}
export function Panel({ block }: Props): ReactNode {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-md border bg-card p-4">
      {typeof block.title === "string" && <h3 className="font-semibold">{block.title}</h3>}
      {block.type === "chart" && <Chart chart={block} />}
      {block.type === "tasks" && <Tasks tasks={block} />}
      {block.type === "table" && <Table table={block} />}
    </section>
  );
}
