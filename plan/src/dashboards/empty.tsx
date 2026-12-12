import type { ReactNode } from "react";
import { words } from "./labels.ts";

export function Empty(): ReactNode {
  return (
    <div className="hidden flex-col gap-3 rounded-md border bg-card p-4 only:flex">
      <p>{words.empty}</p>
      <code className="text-xs text-muted-foreground">{words.example}</code>
    </div>
  );
}
