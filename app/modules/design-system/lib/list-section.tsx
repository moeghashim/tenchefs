import type { ListParts } from "./parts.ts";
import type { ReactNode } from "react";
import { useId } from "react";

export function ListSection(parts: ListParts): ReactNode {
  const id = useId();
  return (
    <section aria-labelledby={id} className="px-2 py-3">
      <h3 className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase" id={id}>
        {parts.label}
      </h3>
      {parts.children}
    </section>
  );
}
