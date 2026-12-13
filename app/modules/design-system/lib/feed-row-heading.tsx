import type { ReactNode } from "react";

interface FeedRowHeadingParts {
  readonly children: string | null;
}

export function FeedRowHeading(parts: FeedRowHeadingParts): ReactNode {
  return (
    parts.children !== null && (
      <h3 className="mb-0.5 text-[13px] leading-snug font-semibold break-words text-foreground">{parts.children}</h3>
    )
  );
}
