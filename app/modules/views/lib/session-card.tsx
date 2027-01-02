import { ActionGroup, Button } from "../../design-system/controls.tsx";
import { Muted, Tag } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { SessionList } from "../../board/index.ts";
import type { SessionView } from "../../logins/index.ts";
import { sessionDetail } from "./sessions-words.ts";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

interface SessionCardProps {
  readonly session: SessionView;
  readonly sessionList: SessionList;
}

export function SessionCard(props: SessionCardProps): ReactNode {
  const { session, sessionList } = props;
  const handleRevoke = useCallback(() => {
    sessionList.askRevoke(session);
  }, [session, sessionList]);
  return (
    <ActionGroup label={session.where}>
      {session.current && <Tag label={textOf("sessionCard.current")} />}
      <Muted>{sessionDetail(session)}</Muted>
      <Button onClick={handleRevoke}>{textOf("sessionCard.revoke")}</Button>
    </ActionGroup>
  );
}
