import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function ClosedPill(): ReactNode {
  return (
    <span className="self-center rounded-full bg-muted-foreground px-1.5 py-px text-[11px] leading-tight font-medium text-background">
      {textOf("closedPill.closed")}
    </span>
  );
}
