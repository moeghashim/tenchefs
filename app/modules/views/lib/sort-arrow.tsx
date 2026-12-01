import type { ReactNode } from "react";
import type { SortDirection } from "../../board/index.ts";

interface SortArrowProps {
  readonly direction: SortDirection | null;
}

function pathOf(direction: SortDirection | null): string {
  if (direction === "descending") {
    return "M8 3v10M4.5 9.5 8 13l3.5-3.5";
  }
  if (direction === "ascending") {
    return "M8 13V3M4.5 6.5 8 3l3.5 3.5";
  }
  return "M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3";
}

export function SortArrow(props: SortArrowProps): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className="h-3.5 w-3.5 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.4"
      viewBox="0 0 16 16"
    >
      <path d={pathOf(props.direction)} />
    </svg>
  );
}
