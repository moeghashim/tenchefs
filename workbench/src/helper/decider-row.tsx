import type { ReactNode } from "react";
import { useMemo } from "react";

interface DeciderRowProps {
  readonly decider: string;
  readonly count: number;
}

const STEP_WIDTH = 3;

const ONE = 1;

function stepsOf(count: number): string {
  if (count === ONE) {
    return `${count} step`;
  }
  return `${count} steps`;
}

export function DeciderRow(props: DeciderRowProps): ReactNode {
  const width = useMemo(() => ({ width: `${props.count * STEP_WIDTH}rem` }), [props.count]);
  return (
    <p className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-4">
      <span className="font-mono text-sm">{props.decider}</span>
      <span className="flex items-center gap-3 text-muted-foreground">
        <span className="h-2 rounded-full bg-foreground" style={width} />
        {stepsOf(props.count)}
      </span>
    </p>
  );
}
