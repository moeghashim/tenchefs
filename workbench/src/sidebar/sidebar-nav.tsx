import { NavLink } from "./nav-link.tsx";
import type { ReactNode } from "react";
import type { Route } from "../route.ts";

interface SidebarNavProps {
  readonly route: Route;
  readonly inboxCount: number;
}

const TEXT = {
  architecture: "Architecture",
  inbox: "Inbox",
  live: "Live system",
  template: "Company template",
} as const;

export function SidebarNav(props: SidebarNavProps): ReactNode {
  const { page } = props.route;
  return (
    <nav className="flex flex-col gap-1">
      <NavLink count={props.inboxCount} current={false} href="/#/inbox" label={TEXT.inbox} />
      <NavLink current={page === "architecture"} href="#/architecture" label={TEXT.architecture} />
      <NavLink current={page === "template"} href="#/template" label={TEXT.template} />
      <NavLink current={page === "live"} href="#/live" label={TEXT.live} />
    </nav>
  );
}
