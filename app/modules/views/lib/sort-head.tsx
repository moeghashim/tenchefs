import { ActionsHeader } from "./actions-header.tsx";
import type { ReactNode } from "react";
import type { SortDirection } from "../../board/index.ts";
import { SortHeader } from "./sort-header.tsx";

interface TableColumn<Column extends string> {
  readonly column: Column;
  readonly label: string;
}

interface TableSort<Column extends string> {
  readonly column: Column;
  readonly direction: SortDirection;
}

interface SortHeadProps<Column extends string> {
  readonly columns: readonly TableColumn<Column>[];
  readonly sort: TableSort<Column>;
  readonly onSort: (column: Column) => void;
  readonly actions: string;
}

function directionOf<Column extends string>(sort: TableSort<Column>, column: Column): SortDirection | null {
  if (sort.column === column) {
    return sort.direction;
  }
  return null;
}

export function SortHead<Column extends string>(props: SortHeadProps<Column>): ReactNode {
  const { onSort, sort } = props;
  return (
    <thead className="bg-muted/40">
      <tr>
        {props.columns.map(({ column, label }) => (
          <SortHeader
            column={column}
            direction={directionOf(sort, column)}
            key={column}
            label={label}
            onSort={onSort}
          />
        ))}
        <ActionsHeader label={props.actions} />
      </tr>
    </thead>
  );
}

export type { TableColumn, TableSort };
