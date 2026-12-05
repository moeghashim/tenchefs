import type { Earlier, EarlierState } from "../../unread/index.ts";
import { FeedNote, MoreButton, NearEnd } from "../../design-system/feed.tsx";
import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";

const NONE = 0;

const TEXT = { end: "That's everything.", loading: "Loading…", retry: "Retry" } as const;

interface EarlierMoreProps {
  readonly earlier: Earlier;
  readonly state: Extract<EarlierState, { readonly status: "loaded" }>;
}

export function EarlierMore(props: EarlierMoreProps): ReactNode {
  const { hasMore, items, more } = props.state;
  const handleLoadMore = props.earlier.loadMore;
  if (!hasMore) {
    return items.length > NONE && <FeedNote place="end">{TEXT.end}</FeedNote>;
  }
  if (more.status === "loading") {
    return <FeedNote place="end">{TEXT.loading}</FeedNote>;
  }
  if (more.status === "failed") {
    return (
      <>
        <Alert>{`Couldn't load more (${more.code}): ${more.message}`}</Alert>
        <MoreButton onClick={handleLoadMore}>{TEXT.retry}</MoreButton>
      </>
    );
  }
  return <NearEnd onNear={handleLoadMore} />;
}
