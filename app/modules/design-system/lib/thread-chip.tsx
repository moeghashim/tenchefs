import type { ReactNode } from "react";
import { ThreadChipIcon } from "./thread-chip-icon.tsx";
import { ThreadChipTitle } from "./thread-chip-title.tsx";
import { Tooltip } from "./tooltip.tsx";
import { useMemo } from "react";

interface ThreadChipParts {
  readonly children: string;
  readonly closed: boolean;
  readonly href: string;
  readonly shortlink: string;
}

export function ThreadChip(parts: ThreadChipParts): ReactNode {
  const { shortlink } = parts;
  const lines = useMemo(() => [shortlink], [shortlink]);
  return (
    <Tooltip lines={lines}>
      <a
        className="inline-flex max-w-[min(320px,100%)] items-center gap-1 rounded-full border bg-muted px-[7px] align-bottom text-[13px] leading-[22px] font-medium text-foreground hover:bg-accent"
        href={parts.href}
      >
        <ThreadChipIcon />
        <ThreadChipTitle closed={parts.closed}>{parts.children}</ThreadChipTitle>
      </a>
    </Tooltip>
  );
}
