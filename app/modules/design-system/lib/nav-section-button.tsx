import { ChevronIcon } from "./chevron-icon.tsx";
import type { ReactNode } from "react";

interface NavSectionButtonParts {
  readonly collapsed: boolean;
  readonly label: string;
  readonly onToggle: () => void;
  readonly section: string;
}

export type { NavSectionButtonParts };

export function NavSectionButton(parts: NavSectionButtonParts): ReactNode {
  const handleToggle = parts.onToggle;
  return (
    <button
      aria-expanded={!parts.collapsed}
      className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md px-2 py-1 text-left text-[11px] font-semibold tracking-wider text-muted-foreground hover:bg-hover hover:text-foreground"
      data-section={parts.section}
      onClick={handleToggle}
      type="button"
    >
      <ChevronIcon down={!parts.collapsed} />
      <span className="truncate">{parts.label}</span>
    </button>
  );
}
