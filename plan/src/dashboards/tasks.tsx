import { Array as Arr, pipe } from "effect";
import type { Block } from "./spec.ts";
import type { ReactNode } from "react";
import { keyed } from "./keyed.ts";
import { words } from "./labels.ts";

interface Props {
  readonly tasks: Extract<Block, { readonly type: "tasks" }>;
}
export function Tasks({ tasks }: Props): ReactNode {
  return (
    <ul className="divide-y" aria-label={tasks.title ?? words.tasks}>
      {pipe(
        keyed({ label: (item) => item.text, values: tasks.items }),
        Arr.map(({ value: item, key: itemKey }) => (
          <li className="flex flex-wrap items-baseline gap-2 py-2" key={itemKey}>
            <input type="checkbox" disabled readOnly checked={item.done} aria-label={item.text} />
            <span className="flex-1">{item.text}</span>
            <span className="text-xs text-muted-foreground">{item.owner}</span>
            <span className="text-xs text-muted-foreground">{item.due}</span>
          </li>
        )),
      )}
    </ul>
  );
}
