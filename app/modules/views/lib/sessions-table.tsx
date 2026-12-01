import type { SessionColumn, SessionList } from "../../board/index.ts";
import type { ReactNode } from "react";
import { SortTable } from "./sort-table.tsx";
import type { TableColumn } from "./sort-head.tsx";
import { useSyncExternalStore } from "react";

const TEXT = { actions: "Actions", label: "Sessions" } as const;

const COLUMNS: readonly TableColumn<SessionColumn>[] = [
  { column: "session", label: "Session" },
  { column: "kind", label: "Kind" },
  { column: "lastUsed", label: "Last used" },
  { column: "made", label: "Made" },
  { column: "approvedBy", label: "Approved by" },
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
    <SortTable actions={TEXT.actions} columns={COLUMNS} label={TEXT.label} onSort={handleSort} sort={state.sort}>
      {props.children}
    </SortTable>
  );
}
