import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";

interface PanelLinesProps {
  readonly lines: readonly string[];
}

export function PanelLines(props: PanelLinesProps): ReactNode {
  return (
    <>
      {pipe(
        props.lines,
        Arr.map((line) => (
          <p className="text-muted-foreground" key={line}>
            {line}
          </p>
        )),
      )}
    </>
  );
}
