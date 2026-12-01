import { dateTimeOf, timeOf } from "../../format/index.ts";
import { MUTED_CELL } from "./table-style.ts";
import type { ReactNode } from "react";

interface SessionTimeProps {
  readonly iso: string;
}

export function SessionTime(props: SessionTimeProps): ReactNode {
  const { full } = timeOf(props.iso);
  return (
    <td className={MUTED_CELL} title={full}>
      <span aria-hidden="true">{dateTimeOf(props.iso)}</span>
      <span className="sr-only">{full}</span>
    </td>
  );
}
