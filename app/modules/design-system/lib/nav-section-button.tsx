import { ChevronIcon } from "./chevron-icon.tsx";
import type { ReactNode } from "react";

const BUTTON =
  "flex min-w-0 flex-1 items-center gap-1.5 rounded-md py-1 pr-4 pl-2 text-left text-[11px] font-semibold tracking-wider hover:bg-hover hover:text-foreground";

interface NavSectionButtonParts {
  readonly children: ReactNode;
  readonly collapsed: boolean;
  readonly label: string;
  readonly marked: boolean;
  readonly onToggle: () => void;
  readonly section: string;
}

function lookOf(marked: boolean): string {
  if (marked) {
    return `${BUTTON} text-foreground`;
  }
  return `${BUTTON} text-muted-foreground`;
}

export type { NavSectionButtonParts };

export function NavSectionButton(parts: NavSectionButtonParts): ReactNode {
  const handleToggle = parts.onToggle;
  return (
    <button
      aria-expanded={!parts.collapsed}
      className={lookOf(parts.marked)}
      data-section={parts.section}
      onClick={handleToggle}
      type="button"
    >
      <ChevronIcon down={!parts.collapsed} />
      <span className="flex-1 truncate">{parts.label}</span>
      {parts.children}
    </button>
  );
}
