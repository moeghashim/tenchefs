import { Array as Arr, pipe } from "effect";
import type { Pull } from "../cards.ts";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

interface PullListProps {
  readonly pulls: readonly Pull[];
}

function lineOf(pull: Pull): string {
  return `#${String(pull.number)} ${pull.title} (${pull.state})`;
}

export function PullList(props: PullListProps): ReactNode {
  if (Arr.isReadonlyArrayEmpty(props.pulls)) {
    return null;
  }
  return (
    <ul aria-label={TEXT.pulls} className="flex flex-col gap-0.5">
      {pipe(
        props.pulls,
        Arr.map((pull) => <li key={pull.number}>{lineOf(pull)}</li>),
      )}
    </ul>
  );
}
