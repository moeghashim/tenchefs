import type { PageTab as PageTabParts } from "./members-parts.ts";
import type { ReactNode } from "react";

function tabStyle(current: boolean): string {
  if (current) {
    return "border-foreground text-foreground";
  }
  return "border-transparent text-muted-foreground hover:text-foreground";
}

function currentOf(current: boolean): "page" | false {
  if (current) {
    return "page";
  }
  return false;
}

export function PageTab(parts: PageTabParts): ReactNode {
  return (
    <li>
      <a
        aria-current={currentOf(parts.current)}
        className={`-mb-px inline-flex h-10 items-center border-b-2 text-sm font-medium transition-colors ${tabStyle(parts.current)}`}
        href={parts.href}
      >
        {parts.label}
      </a>
    </li>
  );
}
