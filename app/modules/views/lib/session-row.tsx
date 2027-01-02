import { MUTED_CELL, TABLE_CELL } from "./table-style.ts";
import { approverOf, kindOf, sessionLabel } from "./sessions-words.ts";
import { MoreActions } from "../../design-system/messages.tsx";
import type { ReactNode } from "react";
import type { SessionMenuOf } from "./use-session-menu.ts";
import { SessionName } from "./session-name.tsx";
import { SessionTime } from "./session-time.tsx";
import { textOf } from "../../text/index.ts";
import { useSessionMenu } from "./use-session-menu.ts";

export function SessionRow(props: SessionMenuOf): ReactNode {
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
        <MoreActions choices={choices} label={textOf("sessionRow.actionsFor", { session: sessionLabel(session) })} />
      </td>
    </tr>
  );
}
