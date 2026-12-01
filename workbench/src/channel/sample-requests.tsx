import { DecisionBox } from "./decision-box.tsx";
import type { ReactNode } from "react";
import { ReviewBox } from "./review-box.tsx";

const TEXT = { sample: "Sample: how a change for this bot waits for people." } as const;

export function SampleRequests(): ReactNode {
  return (
    <div className="flex flex-col gap-4">
      <p className="font-mono text-xs text-muted-foreground">{TEXT.sample}</p>
      <ReviewBox />
      <DecisionBox />
    </div>
  );
}
