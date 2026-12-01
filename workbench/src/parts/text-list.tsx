import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";

interface TextListProps {
  readonly items: readonly string[];
}

export function TextList(props: TextListProps): ReactNode {
  return (
    <ul className="flex flex-col gap-2">
      {pipe(
        props.items,
        Arr.map((item) => <li key={item}>{item}</li>),
      )}
    </ul>
  );
}
