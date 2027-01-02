import { FeedText } from "../../design-system/feed.tsx";
import { MessageAttachments } from "./message-attachments.tsx";
import type { ParsedQuery } from "../../search/index.ts";
import type { ReactNode } from "react";
import { ResultOption } from "../../design-system/controls.tsx";
import type { SearchResult } from "../../sdk/index.ts";
import { SearchText } from "./search-text.tsx";
import { textOf } from "../../text/index.ts";
import { useAuthor } from "./use-author.ts";
import { useTimeAgo } from "./use-time-ago.ts";

const ACTIONS = { reply: "searchResultRow.reply", "top-level": "searchResultRow.post" } as const;
const SEPARATOR = " · ";

interface SearchResultRowProps {
  readonly result: SearchResult;
  readonly query: ParsedQuery;
}

function detailOf({ result, time }: { readonly result: SearchResult; readonly time: string }): string {
  const { message } = result;
  const closed = [textOf("searchResultRow.closed")].filter(() => result.threadClosed);
  return [textOf(ACTIONS[message.kind], { channel: message.channel }), ...closed, time].join(SEPARATOR);
}

export function SearchResultRow(props: SearchResultRowProps): ReactNode {
  const { message } = props.result;
  const { displayName } = useAuthor(message.author);
  const time = useTimeAgo(message.createdAt);
  return (
    <ResultOption detail={detailOf({ result: props.result, time })} label={displayName ?? message.author.name}>
      <FeedText unread>
        <SearchText query={props.query} text={message.text} />
      </FeedText>
      <MessageAttachments linked={false} message={message} />
    </ResultOption>
  );
}
