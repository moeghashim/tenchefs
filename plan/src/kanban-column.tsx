import type { Card } from "./cards.ts";
import { ColumnCards } from "./column-cards.tsx";
import { ColumnHead } from "./column-head.tsx";
import type { ReactNode } from "react";

interface KanbanColumnProps {
  readonly title: string;
  readonly hint: string;
  readonly cards: readonly Card[];
  readonly empty: string;
}

export function KanbanColumn(props: KanbanColumnProps): ReactNode {
  return (
    <section className="flex min-h-0 flex-col gap-3 rounded-xl bg-muted p-3">
      <ColumnHead count={props.cards.length} hint={props.hint} title={props.title} />
      <ColumnCards cards={props.cards} empty={props.empty} />
    </section>
  );
}
