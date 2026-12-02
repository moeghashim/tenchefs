import { KanbanBoard } from "./kanban-board.tsx";
import type { PlanStore } from "./plan-store.ts";
import type { ReactNode } from "react";
import { SourceNote } from "./source-note.tsx";
import { TEXT } from "./text.ts";
import { useSyncExternalStore } from "react";

interface PlanPageProps {
  readonly store: PlanStore;
}

export function PlanPage(props: PlanPageProps): ReactNode {
  const view = useSyncExternalStore(props.store.subscribe, props.store.view);
  return (
    <main className="flex h-dvh flex-col gap-4 bg-background p-6 font-sans text-foreground">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">{TEXT.title}</h1>
        <p className="text-muted-foreground">{TEXT.intro}</p>
      </header>
      <SourceNote source={view.github} text={TEXT.githubFailed} />
      <SourceNote link source={view.board} text={TEXT.boardFailed} />
      <KanbanBoard view={view} />
    </main>
  );
}
