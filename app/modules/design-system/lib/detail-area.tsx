import type { ListParts } from "./parts.ts";
import type { ReactNode } from "react";

export function DetailArea(parts: ListParts): ReactNode {
  return (
    <section aria-label={parts.label} className="min-h-0 flex-1 overflow-y-auto">
      {parts.children}
    </section>
  );
}
