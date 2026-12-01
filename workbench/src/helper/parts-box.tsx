import { Array as Arr, pipe } from "effect";
import { Frame } from "../parts/frame.tsx";
import type { Part } from "../sample.ts";
import { PartRow } from "./part-row.tsx";
import type { ReactNode } from "react";

interface PartsBoxProps {
  readonly label: string;
  readonly parts: readonly Part[];
}

export function PartsBox(props: PartsBoxProps): ReactNode {
  return (
    <Frame label={props.label}>
      {pipe(
        props.parts,
        Arr.map((part) => <PartRow key={part.name} part={part} />),
      )}
    </Frame>
  );
}
