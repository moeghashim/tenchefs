type Column = "doing" | "done" | "todo" | "waiting";

interface Card {
  readonly key: string;
  readonly column: Column;
  readonly title: string;
  readonly href: string;
  readonly meta: string;
}

export type { Card, Column };
