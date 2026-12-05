import type { ButtonParts } from "./parts.ts";
import type { ReactNode } from "react";

export function MoreButton(parts: ButtonParts): ReactNode {
  const { onClick } = parts;
  return (
    <button
      className="mt-2 flex w-full items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-hover hover:text-foreground focus-visible:ring-1 focus-visible:outline-none"
      onClick={onClick}
      type="button"
    >
      {parts.children}
    </button>
  );
}
