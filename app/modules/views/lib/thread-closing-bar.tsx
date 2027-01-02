import { ClosedBy } from "./closed-by.tsx";
import type { Closing } from "../../messages/index.ts";
import { ClosingRefusal } from "./closing-refusal.tsx";
import type { ReactNode } from "react";
import { ThreadBar } from "../../design-system/messages.tsx";
import type { ThreadClosing } from "../../board/index.ts";
import type { TopLevelMessage } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface ThreadClosingBarProps {
  readonly closing: ThreadClosing;
  readonly parent: TopLevelMessage;
}

function closingOf(parent: TopLevelMessage): Closing | null {
  const { closedAt = null, closedBy = null } = parent;
  if (closedAt === null || closedBy === null) {
    return null;
  }
  return { closedAt, closedBy };
}

interface BarAction {
  readonly icon: "close" | "reopen";
  readonly name: string;
}

function actionOf(closed: Closing | null): BarAction {
  if (closed === null) {
    return { icon: "close", name: textOf("threadClosingBar.close") };
  }
  return { icon: "reopen", name: textOf("threadClosingBar.reopen") };
}

export function ThreadClosingBar(props: ThreadClosingBarProps): ReactNode {
  const { closing } = props;
  const { id } = props.parent;
  const closed = closingOf(props.parent);
  const { icon, name } = actionOf(closed);
  const handleAction = useCallback(() => {
    closing[icon](id);
  }, [closing, icon, id]);
  return (
    <>
      <ThreadBar actionIcon={icon} actionName={name} onAction={handleAction}>
        {closed !== null && <ClosedBy closing={closed} />}
      </ThreadBar>
      <ClosingRefusal />
    </>
  );
}
