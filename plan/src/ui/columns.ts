import { Array as Arr, pipe } from "effect";
import type { Card, Column } from "../cards.ts";
import { TEXT } from "./text.ts";

interface ColumnSpec {
  readonly column: Column;
  readonly title: string;
  readonly hint: string;
  readonly empty: string;
}

interface Filled {
  readonly spec: ColumnSpec;
  readonly cards: readonly Card[];
}

const COLUMNS: readonly ColumnSpec[] = [
  { column: "waiting", empty: TEXT.noneWaiting, hint: TEXT.waitingHint, title: TEXT.waiting },
  { column: "todo", empty: TEXT.noneTodo, hint: TEXT.todoHint, title: TEXT.todo },
  { column: "doing", empty: TEXT.noneDoing, hint: TEXT.doingHint, title: TEXT.doing },
  { column: "done", empty: TEXT.noneDone, hint: TEXT.doneHint, title: TEXT.done },
];

function filled(cards: readonly Card[]): readonly Filled[] {
  return pipe(
    COLUMNS,
    Arr.map((spec) => ({
      cards: pipe(
        cards,
        Arr.filter((card) => card.column === spec.column),
      ),
      spec,
    })),
  );
}

export type { ColumnSpec, Filled };
export { filled };
