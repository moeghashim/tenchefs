import { Array as Arr, pipe } from "effect";
import { Frame } from "../parts/frame.tsx";
import { LoopRow } from "./loop-row.tsx";
import type { ReactNode } from "react";
import { requestPath } from "../sample.ts";

const TEXT = {
  label: "The loop",
  note: "This is the request path. The trigger path has 4 more steps, not built.",
} as const;

export function LoopBox(): ReactNode {
  return (
    <Frame label={TEXT.label}>
      <ol className="flex flex-col gap-3">
        {pipe(
          requestPath,
          Arr.map((step) => <LoopRow key={step.number} step={step} />),
        )}
      </ol>
      <p className="text-muted-foreground">{TEXT.note}</p>
    </Frame>
  );
}
