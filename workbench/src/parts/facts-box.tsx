import { Array as Arr, pipe } from "effect";
import type { Fact } from "../sample.ts";
import { FactRow } from "./fact-row.tsx";
import { Frame } from "./frame.tsx";
import type { ReactNode } from "react";

interface FactsBoxProps {
  readonly label: string;
  readonly facts: readonly Fact[];
  readonly mono?: boolean;
  readonly children?: ReactNode;
}

export function FactsBox(props: FactsBoxProps): ReactNode {
  const mono = props.mono === true;
  return (
    <Frame label={props.label}>
      {pipe(
        props.facts,
        Arr.map((fact) => <FactRow fact={fact} key={fact.label} mono={mono} />),
      )}
      {props.children}
    </Frame>
  );
}
