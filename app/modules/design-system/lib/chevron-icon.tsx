import type { ReactNode } from "react";

interface ChevronIconParts {
  readonly down: boolean;
}

function chevronStyle(down: boolean): string {
  if (down) {
    return "h-3 w-3 shrink-0 rotate-90";
  }
  return "h-3 w-3 shrink-0";
}

export function ChevronIcon(parts: ChevronIconParts): ReactNode {
  return (
    <svg
      aria-hidden="true"
      className={chevronStyle(parts.down)}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      viewBox="0 0 16 16"
    >
      <path d="M6 3.5 10.5 8 6 12.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
