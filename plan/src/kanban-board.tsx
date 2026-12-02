import { Array as Arr, pipe } from "effect";
import type { Card, Column } from "./cards.ts";
import type { PlanView, Source } from "./plan-view.ts";
import { KanbanColumn } from "./kanban-column.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

interface KanbanBoardProps {
  readonly view: PlanView;
}

function inColumn(cards: readonly Card[], column: Column): readonly Card[] {
  return pipe(
    cards,
    Arr.filter((card) => card.column === column),
  );
}

function emptyText(source: Source, none: string): string {
  if (source === "loading") {
    return TEXT.loading;
  }
  return none;
}

export function KanbanBoard(props: KanbanBoardProps): ReactNode {
  const { view } = props;
  return (
    <div className="grid min-h-0 flex-1 grid-cols-4 gap-4">
      <KanbanColumn
        cards={inColumn(view.issues, "todo")}
        empty={emptyText(view.github, TEXT.noneTodo)}
        hint={TEXT.todoHint}
        title={TEXT.todo}
      />
      <KanbanColumn
        cards={inColumn(view.issues, "doing")}
        empty={emptyText(view.github, TEXT.noneDoing)}
        hint={TEXT.doingHint}
        title={TEXT.doing}
      />
      <KanbanColumn
        cards={view.waiting}
        empty={emptyText(view.board, TEXT.noneWaiting)}
        hint={TEXT.waitingHint}
        title={TEXT.waiting}
      />
      <KanbanColumn
        cards={inColumn(view.issues, "done")}
        empty={emptyText(view.github, TEXT.noneDone)}
        hint={TEXT.doneHint}
        title={TEXT.done}
      />
    </div>
  );
}
