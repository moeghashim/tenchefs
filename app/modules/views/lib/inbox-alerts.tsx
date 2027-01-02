import { FeedHeading, FeedList } from "../../design-system/feed.tsx";
import type { InboxAlert, OfflineAlertId, PublicId } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { UnreadAlertRow } from "./unread-alert-row.tsx";
import { textOf } from "../../text/index.ts";

const NONE = 0;

interface InboxAlertsProps {
  readonly alerts: readonly InboxAlert[];
  readonly onMarkRead: (id: OfflineAlertId) => void;
  readonly onRevoke: (session: PublicId) => void;
  readonly onUpdate: () => void;
}

export function InboxAlerts(props: InboxAlertsProps): ReactNode {
  const { alerts, onMarkRead, onRevoke, onUpdate } = props;
  return (
    alerts.length > NONE && (
      <>
        <FeedHeading count={alerts.length} title={textOf("inboxAlerts.title")} />
        <FeedList label={textOf("inboxAlerts.title")}>
          {alerts.map((alert) => (
            <UnreadAlertRow
              alert={alert}
              key={alert.id}
              onMarkRead={onMarkRead}
              onRevoke={onRevoke}
              onUpdate={onUpdate}
            />
          ))}
        </FeedList>
      </>
    )
  );
}
