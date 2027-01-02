import type { ReactNode } from "react";
import type { SessionView } from "../../logins/index.ts";
import { TABLE_CELL } from "./table-style.ts";
import { Tag } from "../../design-system/content.tsx";
import { sessionLabel } from "./sessions-words.ts";
import { textOf } from "../../text/index.ts";

interface SessionNameProps {
  readonly session: SessionView;
}

export function SessionName(props: SessionNameProps): ReactNode {
  const { session } = props;
  return (
    <th className={`${TABLE_CELL} text-left font-normal`} scope="row">
      <span className="inline-flex items-center gap-2">
        {sessionLabel(session)}
        {session.current && <Tag label={textOf("sessionName.current")} />}
      </span>
    </th>
  );
}
