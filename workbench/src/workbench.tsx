import type { Board } from "./board.ts";
import { PageFor } from "./page-for.tsx";
import type { ReactNode } from "react";
import { Sidebar } from "./sidebar/sidebar.tsx";
import { useRoute } from "./route.ts";
import { useSyncExternalStore } from "react";

interface WorkbenchProps {
  readonly board: Board;
}

export function Workbench(props: WorkbenchProps): ReactNode {
  const { board } = props;
  const view = useSyncExternalStore(board.subscribe, board.view);
  const route = useRoute();
  return (
    <div className="grid h-dvh grid-cols-[17rem_minmax(0,1fr)] bg-background font-sans text-foreground">
      <Sidebar route={route} view={view} />
      <main className="min-h-0 overflow-y-auto">
        <PageFor board={board} route={route} view={view} />
      </main>
    </div>
  );
}
