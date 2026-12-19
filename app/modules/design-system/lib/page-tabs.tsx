import { PageTab } from "./page-tab.tsx";
import type { PageTabsParts } from "./members-parts.ts";
import type { ReactNode } from "react";

export function PageTabs(parts: PageTabsParts): ReactNode {
  return (
    <nav aria-label={parts.label} className="border-b px-4">
      <ul className="flex gap-4">
        {parts.tabs.map((tab) => (
          <PageTab current={tab.current} href={tab.href} key={tab.href} label={tab.label} />
        ))}
      </ul>
    </nav>
  );
}
