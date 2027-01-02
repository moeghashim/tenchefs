import { Alert, Skeleton } from "../../design-system/content.tsx";
import { EarlierItems } from "./earlier-items.tsx";
import { EarlierMore } from "./earlier-more.tsx";
import { EarlierNotices } from "./earlier-notices.tsx";
import { FeedHeading } from "../../design-system/feed.tsx";
import type { InboxRows } from "./use-inbox-rows.ts";
import type { InboxSelection } from "../../paths/index.ts";
import type { ReactNode } from "react";
import type { Unread } from "../../unread/index.ts";
import { heldKeys } from "./use-inbox-rows.ts";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface InboxEarlierProps {
  readonly unread: Pick<Unread, "alerts" | "deactivatedQuietAgents" | "deactivationOffers" | "earlier" | "nudges">;
  readonly me: string;
  readonly rows: InboxRows;
  readonly selected: InboxSelection | null;
}

export function InboxEarlier(props: InboxEarlierProps): ReactNode {
  const { unread } = props;
  const { earlier } = unread;
  const state = useSyncExternalStore(earlier.subscribe, earlier.snapshot);
  if (state.status === "loading") {
    return <Skeleton width="long" />;
  }
  if (state.status === "failed") {
    return (
      <Alert>{textOf("inboxEarlier.couldntLoadWhatYouveRead", { code: state.code, message: state.message })}</Alert>
    );
  }
  return (
    <>
      <FeedHeading count={null} title={textOf("inboxEarlier.title")} />
      <EarlierNotices unread={unread} />
      <EarlierItems
        alerts={unread.alerts}
        hasMore={state.hasMore}
        hidden={heldKeys(props.rows)}
        items={state.items}
        label={textOf("inboxEarlier.title")}
        me={props.me}
        selected={props.selected}
      />
      <EarlierMore earlier={earlier} state={state} />
    </>
  );
}
