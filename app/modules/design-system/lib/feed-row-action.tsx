import type { ReactNode } from "react";
import { textWith } from "../../text/index.ts";

type FeedAction = "inboxRowView.post" | "inboxRowView.reply" | "nudgeRow.action";

interface FeedRowActionParts {
  readonly action: FeedAction;
  readonly channel: string;
}

export function FeedRowAction({ action, channel }: FeedRowActionParts): ReactNode {
  return (
    <span className="truncate text-muted-foreground">
      {textWith(action, { channel: <span className="font-mono text-xs">{`#${channel}`}</span> })}
    </span>
  );
}

export type { FeedAction };
