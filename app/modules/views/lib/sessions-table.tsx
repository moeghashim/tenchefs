import type { SessionColumn, SessionList } from "../../board/index.ts";
import type { ReactNode } from "react";
import { SortTable } from "./sort-table.tsx";
import type { TableColumn } from "./sort-head.tsx";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

const COLUMNS: readonly TableColumn<SessionColumn>[] = [
  { column: "session", label: "sessionsTable.session" },
  { column: "kind", label: "sessionsTable.kind" },
  { column: "lastUsed", label: "sessionsTable.lastUsed" },
  { column: "made", label: "sessionsTable.made" },
  { column: "approvedBy", label: "sessionsTable.approvedBy" },
];

interface SessionsTableProps {
  readonly sessionList: SessionList;
  readonly children: ReactNode;
}

export function SessionsTable(props: SessionsTableProps): ReactNode {
  const { sessionList } = props;
  const state = useSyncExternalStore(sessionList.subscribe, sessionList.snapshot);
  const handleSort = sessionList.sortBy;
  return (
    <SortTable
      actions={textOf("sessionsTable.actions")}
      columns={COLUMNS}
      label={textOf("sessionsTable.label")}
      onSort={handleSort}
      sort={state.sort}
    >
      {props.children}
    </SortTable>
  );
}
