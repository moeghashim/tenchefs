import type { BoardView } from "../board-reads.ts";
import { Brand } from "./brand.tsx";
import type { ReactNode } from "react";
import type { Route } from "../route.ts";
import { SidebarChannels } from "./sidebar-channels.tsx";
import { SidebarHelpers } from "./sidebar-helpers.tsx";
import { SidebarNav } from "./sidebar-nav.tsx";
import { SidebarPeople } from "./sidebar-people.tsx";

interface SidebarProps {
  readonly route: Route;
  readonly view: BoardView;
}

export function Sidebar(props: SidebarProps): ReactNode {
  const { route, view } = props;
  return (
    <aside className="flex min-h-0 flex-col gap-6 overflow-y-auto border-r border-border px-3 py-6">
      <Brand />
      <SidebarNav inboxCount={view.inboxCount} route={route} />
      <SidebarChannels channels={view.channels} route={route} />
      <SidebarHelpers route={route} />
      <SidebarPeople people={view.people} />
    </aside>
  );
}
