import { Array as Arr, pipe } from "effect";
import { KanbanColumn } from "./kanban-column.tsx";
import type { PlanView } from "../plan-view.ts";
import type { ReactNode } from "react";
import { filled } from "./columns.ts";
import { useMemo } from "react";

interface KanbanBoardProps {
  readonly open: string;
  readonly view: PlanView;
}

export function KanbanBoard(props: KanbanBoardProps): ReactNode {
  const { open, view } = props;
  const columns = useMemo(() => filled([...view.waiting, ...view.issues]), [view.issues, view.waiting]);
  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 sm:grid-cols-2 xl:grid-cols-4">
      {pipe(
        columns,
        Arr.map((column) => (
          <KanbanColumn cards={column.cards} key={column.spec.column} open={open} spec={column.spec} />
        )),
      )}
    </div>
  );
}
