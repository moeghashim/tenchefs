import type { ReactNode } from "react";
import { SortArrow } from "./sort-arrow.tsx";
import type { SortDirection } from "../../board/index.ts";
import { useCallback } from "react";

interface SortHeaderProps<Column extends string> {
  readonly column: Column;
  readonly label: string;
  readonly direction: SortDirection | null;
  readonly onSort: (column: Column) => void;
}

const HEADER = "px-3 py-2 text-left font-normal";
const ACTIVE = "inline-flex items-center gap-1 rounded-sm text-foreground";
const IDLE = "inline-flex items-center gap-1 rounded-sm text-muted-foreground hover:text-foreground";

function buttonLook(direction: SortDirection | null): string {
  if (direction === null) {
    return IDLE;
  }
  return ACTIVE;
}

export function SortHeader<Column extends string>(props: SortHeaderProps<Column>): ReactNode {
  const { column, direction, onSort } = props;
  const handleSort = useCallback(() => {
    onSort(column);
  }, [column, onSort]);
  return (
    <th aria-sort={direction ?? "none"} className={HEADER} scope="col">
      <button className={buttonLook(direction)} onClick={handleSort} type="button">
        {props.label}
        <SortArrow direction={direction} />
      </button>
    </th>
  );
}
