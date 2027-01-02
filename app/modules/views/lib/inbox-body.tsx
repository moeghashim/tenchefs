import { Alert, Skeleton } from "../../design-system/content.tsx";
import type { ComponentProps, ReactNode } from "react";
import type { OfflineAlertId, PublicId } from "../../sdk/index.ts";
import { FeedNote } from "../../design-system/feed.tsx";
import { InboxAlerts } from "./inbox-alerts.tsx";
import { InboxSections } from "./inbox-sections.tsx";
import type { UnreadState } from "../../unread/index.ts";
import { besideCountOf } from "./beside-count.ts";
import { textOf } from "../../text/index.ts";

const NONE = 0;

type SectionsProps = ComponentProps<typeof InboxSections>;

interface InboxBodyProps {
  readonly actions: SectionsProps["actions"];
  readonly unread: UnreadState;
  readonly me: string;
  readonly rows: SectionsProps["rows"];
  readonly selected: SectionsProps["selected"];
  readonly onMarkAlertRead: (id: OfflineAlertId) => void;
  readonly onRevokeSession: (session: PublicId) => void;
  readonly onUpdateBoard: () => void;
  readonly notices: SectionsProps["notices"];
}

export function InboxBody(props: InboxBodyProps): ReactNode {
  const { unread } = props;
  if (unread.status === "loading") {
    return (
      <>
        <Skeleton width="short" />
        <Skeleton width="long" />
      </>
    );
  }
  if (unread.status === "failed") {
    return <Alert>{textOf("inboxBody.couldntLoadTheInbox", { code: unread.code, message: unread.message })}</Alert>;
  }
  return (
    <>
      {unread.items.length + besideCountOf(unread) === NONE && (
        <FeedNote place="empty">{textOf("inboxBody.empty")}</FeedNote>
      )}
      <InboxAlerts
        alerts={unread.alerts}
        onMarkRead={props.onMarkAlertRead}
        onRevoke={props.onRevokeSession}
        onUpdate={props.onUpdateBoard}
      />
      <InboxSections
        actions={props.actions}
        besides={besideCountOf(unread) - unread.alerts.length}
        me={props.me}
        notices={props.notices}
        rows={props.rows}
        selected={props.selected}
        unread={unread}
      />
    </>
  );
}
