import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

export function StateLegend(): ReactNode {
  return (
    <p className="flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <i className="size-3 rounded-sm border border-online bg-diff-added" />
        {TEXT.stateLive}
      </span>
      <span className="flex items-center gap-1.5">
        <i className="size-3 rounded-sm border border-link" />
        {TEXT.stateCode}
      </span>
      <span className="flex items-center gap-1.5">
        <i className="size-3 rounded-sm border border-dashed border-muted-foreground" />
        {TEXT.statePlanned}
      </span>
    </p>
  );
}
