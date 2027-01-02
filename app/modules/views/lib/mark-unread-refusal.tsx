import { Alert } from "../../design-system/content.tsx";
import type { MessageMenu } from "../../unread/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface MarkUnreadRefusalProps {
  readonly menu: MessageMenu;
}

export function MarkUnreadRefusal(props: MarkUnreadRefusalProps): ReactNode {
  const { menu } = props;
  const refusal = useSyncExternalStore(menu.subscribe, menu.refusal);
  if (refusal === null) {
    return null;
  }
  return (
    <Alert>
      {textOf("markUnreadRefusal.couldntMarkTheMessageUnread", { code: refusal.code, message: refusal.message })}
    </Alert>
  );
}
