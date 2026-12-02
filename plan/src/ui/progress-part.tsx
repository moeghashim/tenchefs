import { Array as Arr, pipe } from "effect";
import type { Count } from "./counts.ts";
import type { Part } from "../prd.ts";
import type { ReactNode } from "react";
import { RequirementCell } from "./requirement-cell.tsx";
import { TEXT } from "./text.ts";
import { counted } from "./counts.ts";

interface ProgressPartProps {
  readonly part: Part;
}

const STARTED = "flex flex-col gap-1.5 rounded-md border bg-surface p-3";

const UNSTARTED = `${STARTED} opacity-60`;

function lookOf(count: Count): string {
  if (count.any) {
    return STARTED;
  }
  return UNSTARTED;
}

export function ProgressPart(props: ProgressPartProps): ReactNode {
  const { part } = props;
  const count = counted(part.requirements);
  return (
    <article className={lookOf(count)}>
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-medium">{part.name}</h3>
        <span className="text-xs text-muted-foreground tabular-nums">{TEXT.ofCount(count)}</span>
      </header>
      <ul aria-label={part.name} className="flex flex-wrap gap-1">
        {pipe(
          part.requirements,
          Arr.map((requirement) => <RequirementCell key={requirement.code} requirement={requirement} />),
        )}
      </ul>
    </article>
  );
}
