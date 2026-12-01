import { Alert } from "../../design-system/content.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { ReactNode } from "react";
import type { SessionList } from "../../board/index.ts";
import { SessionRow } from "./session-row.tsx";
import { SessionsBar } from "./sessions-bar.tsx";
import { SessionsConfirm } from "./sessions-confirm.tsx";
import { SessionsTable } from "./sessions-table.tsx";
import { alertOf } from "./sessions-words.ts";
import { sortedSessions } from "./session-order.ts";
import { useSyncExternalStore } from "react";

interface SessionsSectionProps {
  readonly keymap: Keymap;
  readonly sessionList: SessionList;
  readonly onLogOut: () => void;
}

export function SessionsSection(props: SessionsSectionProps): ReactNode {
  const { keymap, onLogOut, sessionList } = props;
  const state = useSyncExternalStore(sessionList.subscribe, sessionList.snapshot);
  const sessions = sortedSessions({ sessions: state.sessions ?? [], sort: state.sort });
  const failed = alertOf(state);
  return (
    <>
      <SessionsBar sessionList={sessionList} />
      <SessionsTable sessionList={sessionList}>
        {sessions.map((session) => (
          <SessionRow
            keymap={keymap}
            key={session.id}
            onLogOut={onLogOut}
            session={session}
            sessionList={sessionList}
          />
        ))}
      </SessionsTable>
      {failed !== null && <Alert>{failed}</Alert>}
      <SessionsConfirm sessionList={sessionList} />
    </>
  );
}
