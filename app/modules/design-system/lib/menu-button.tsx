import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface MenuButtonParts {
  readonly open: boolean;
  readonly onClick: () => void;
}

function labelOf(open: boolean): string {
  if (open) {
    return textOf("menuButton.close");
  }
  return textOf("menuButton.open");
}

export function MenuButton(parts: MenuButtonParts): ReactNode {
  const handleClick = parts.onClick;
  return (
    <button
      aria-expanded={parts.open}
      aria-label={labelOf(parts.open)}
      className="relative z-40 rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
      onClick={handleClick}
      type="button"
    >
      <svg
        aria-hidden="true"
        className="h-4 w-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        viewBox="0 0 16 16"
      >
        <path d="M2 4h12M2 8h12M2 12h12" strokeLinecap="round" />
      </svg>
    </button>
  );
}
