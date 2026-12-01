import type { TableColumn, TableSort } from "./sort-head.tsx";
import type { ReactNode } from "react";
import { SortHead } from "./sort-head.tsx";

interface SortTableProps<Column extends string> {
  readonly label: string;
  readonly columns: readonly TableColumn<Column>[];
  readonly sort: TableSort<Column>;
  readonly onSort: (column: Column) => void;
  readonly actions: string;
  readonly children: ReactNode;
}

export function SortTable<Column extends string>(props: SortTableProps<Column>): ReactNode {
  return (
    <div className="relative overflow-x-auto rounded-md border [contain:inline-size]">
      <table aria-label={props.label} className="w-full border-collapse text-sm">
        <SortHead actions={props.actions} columns={props.columns} onSort={props.onSort} sort={props.sort} />
        <tbody>{props.children}</tbody>
      </table>
    </div>
  );
}
