import type { NewsText, ThreadSummaryOf } from "./message-marks.ts";
import { newsText, replies } from "./message-marks.ts";
import type { ReactNode } from "react";
import type { ThreadNews } from "../../unread/index.ts";
import { ThreadSummary } from "../../design-system/messages.tsx";
import { textOf } from "../../text/index.ts";
import { useDrawnAuthors } from "./use-author.ts";
import { useTimeAgo } from "./use-time-ago.ts";

interface ReplySummaryProps {
  readonly href: string;
  readonly summary: ThreadSummaryOf;
  readonly news: ThreadNews | null;
}

function labelOf(count: string, fresh: NewsText | null, last: string): string {
  if (fresh === null) {
    return textOf("replySummary.spoken", { count, last });
  }
  return textOf("replySummary.spokenWithNews", { count, last, text: fresh.text });
}

export function ReplySummary({ href, news, summary }: ReplySummaryProps): ReactNode {
  const repliers = useDrawnAuthors(summary.repliers);
  const last = textOf("replySummary.lastReply", { ago: useTimeAgo(summary.latestReplyAt) });
  const count = replies(summary.replyCount);
  const fresh = newsText(news);
  return (
    <ThreadSummary
      count={count}
      href={href}
      label={labelOf(count, fresh, last)}
      last={last}
      news={fresh}
      repliers={repliers}
    />
  );
}
