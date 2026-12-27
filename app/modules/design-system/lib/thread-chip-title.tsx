import type { ReactNode } from "react";

interface ThreadChipTitleParts {
  readonly children: string;
  readonly closed: boolean;
}

export function ThreadChipTitle(parts: ThreadChipTitleParts): ReactNode {
  if (parts.closed) {
    return <s className="truncate text-muted-foreground line-through">{parts.children}</s>;
  }
  return <span className="truncate">{parts.children}</span>;
}
