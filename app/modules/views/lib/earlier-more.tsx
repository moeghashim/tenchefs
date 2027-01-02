import type { Earlier, EarlierState } from "../../unread/index.ts";
import { FeedNote, MoreButton, NearEnd } from "../../design-system/feed.tsx";
import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

const NONE = 0;

interface EarlierMoreProps {
  readonly earlier: Earlier;
  readonly state: Extract<EarlierState, { readonly status: "loaded" }>;
}

export function EarlierMore(props: EarlierMoreProps): ReactNode {
  const { hasMore, items, more } = props.state;
  const handleLoadMore = props.earlier.loadMore;
  if (!hasMore) {
    return items.length > NONE && <FeedNote place="end">{textOf("earlierMore.end")}</FeedNote>;
  }
  if (more.status === "loading") {
    return <FeedNote place="end">{textOf("earlierMore.loading")}</FeedNote>;
  }
  if (more.status === "failed") {
    return (
      <>
        <Alert>{textOf("earlierMore.couldntLoadMore", { code: more.code, message: more.message })}</Alert>
        <MoreButton onClick={handleLoadMore}>{textOf("earlierMore.retry")}</MoreButton>
      </>
    );
  }
  return <NearEnd onNear={handleLoadMore} />;
}
