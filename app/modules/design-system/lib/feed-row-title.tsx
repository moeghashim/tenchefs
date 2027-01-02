import type { FeedAction } from "./feed-row-action.tsx";
import { FeedRowAction } from "./feed-row-action.tsx";
import { FeedRowClosed } from "./feed-row-closed.tsx";
import type { ReactNode } from "react";

interface FeedRowTitleParts {
  readonly author: string;
  readonly authorHref: string;
  readonly displayName: string | null;
  readonly note: string | null;
  readonly bold: boolean;
  readonly action: FeedAction;
  readonly channel: string;
  readonly time: string;
  readonly count: string | null;
  readonly closed: boolean;
}

function weightOf(bold: boolean): string {
  if (bold) {
    return "font-semibold";
  }
  return "font-medium";
}

export function FeedRowTitle(parts: FeedRowTitleParts): ReactNode {
  return (
    <span className="flex items-baseline gap-1.5 text-[13px]">
      <a className={`relative z-10 hover:underline ${weightOf(parts.bold)}`} href={parts.authorHref}>
        {parts.displayName ?? parts.author}
      </a>
      {parts.displayName !== null && <span className="text-xs text-muted-foreground">{`@${parts.author}`}</span>}
      {parts.note !== null && <span className="text-xs text-muted-foreground">{parts.note}</span>}
      <FeedRowAction action={parts.action} channel={parts.channel} />
      <FeedRowClosed closed={parts.closed} />
      <span className="ml-auto flex shrink-0 items-baseline gap-1.5">
        {parts.count !== null && (
          <span className="rounded-full bg-muted px-1.5 font-mono text-[11px] font-medium text-foreground">
            {parts.count}
          </span>
        )}
        <span className="font-mono text-[11px] text-muted-foreground">{parts.time}</span>
      </span>
    </span>
  );
}
