import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import { TableHead } from "../parts/table-head.tsx";
import type { Transition } from "../sample-system.ts";
import { TransitionRow } from "./transition-row.tsx";

interface TransitionTableProps {
  readonly shown: readonly Transition[];
}

const LABELS: readonly string[] = ["From", "Event", "To"];

export function TransitionTable(props: TransitionTableProps): ReactNode {
  return (
    <table className="w-full">
      <TableHead labels={LABELS} />
      <tbody>
        {pipe(
          props.shown,
          Arr.map((transition) => (
            <TransitionRow key={`${transition.from}-${transition.event}`} transition={transition} />
          )),
        )}
      </tbody>
    </table>
  );
}
