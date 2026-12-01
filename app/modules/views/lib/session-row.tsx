import { MUTED_CELL, TABLE_CELL } from "./table-style.ts";
import { approverOf, kindOf, sessionLabel } from "./sessions-words.ts";
import type { Keymap } from "../../keymap/index.ts";
import { MoreActions } from "../../design-system/messages.tsx";
import type { ReactNode } from "react";
import type { SessionList } from "../../board/index.ts";
import { SessionName } from "./session-name.tsx";
import { SessionTime } from "./session-time.tsx";
import type { SessionView } from "../../logins/index.ts";
import { useSessionMenu } from "./use-session-menu.ts";

interface SessionRowProps {
  readonly keymap: Keymap;
  readonly session: SessionView;
  readonly sessionList: SessionList;
  readonly onLogOut: () => void;
}

export function SessionRow(props: SessionRowProps): ReactNode {
  const { session } = props;
  const choices = useSessionMenu(props);
  return (
    <tr className="hover:bg-muted/40" data-session={session.id}>
      <SessionName session={session} />
      <td className={MUTED_CELL}>{kindOf(session)}</td>
      <SessionTime iso={session.lastUsedAt} />
      <SessionTime iso={session.madeAt} />
      <td className={MUTED_CELL}>{approverOf(session)}</td>
      <td className={`${TABLE_CELL} text-right`}>
        <MoreActions choices={choices} label={`Actions for ${sessionLabel(session)}`} />
      </td>
    </tr>
  );
}
