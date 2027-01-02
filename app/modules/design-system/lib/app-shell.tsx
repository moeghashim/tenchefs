import type { Parts } from "./parts.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function AppShell(parts: Parts): ReactNode {
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <header className="flex items-center border-b px-6 py-3">
        <span className="font-mono text-sm font-semibold tracking-tight">{textOf("appShell.name")}</span>
      </header>
      <main className="flex">{parts.children}</main>
    </div>
  );
}
