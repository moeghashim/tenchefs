import type { Card } from "../cards.ts";
import { ColumnCards } from "./column-cards.tsx";
import { ColumnHead } from "./column-head.tsx";
import type { ColumnSpec } from "./columns.ts";
import type { ReactNode } from "react";

interface KanbanColumnProps {
  readonly cards: readonly Card[];
  readonly open: string;
  readonly spec: ColumnSpec;
}

export function KanbanColumn(props: KanbanColumnProps): ReactNode {
  const { spec } = props;
  return (
    <section aria-label={spec.title} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-muted/40 p-2">
      <ColumnHead count={props.cards.length} hint={spec.hint} title={spec.title} />
      <ColumnCards cards={props.cards} empty={spec.empty} open={props.open} />
    </section>
  );
}
