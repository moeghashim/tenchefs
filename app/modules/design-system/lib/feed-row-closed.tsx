import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface FeedRowClosedParts {
  readonly closed: boolean;
}

export function FeedRowClosed(parts: FeedRowClosedParts): ReactNode {
  return (
    parts.closed && (
      <span className="w-fit shrink-0 rounded-full border px-1.5 text-[11px] font-medium text-muted-foreground">
        {textOf("feedRowClosed.closed")}
      </span>
    )
  );
}
