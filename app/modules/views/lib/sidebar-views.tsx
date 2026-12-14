import { NavLink, NavList } from "../../design-system/layout.tsx";
import { GITHUB_PROJECTS_URL } from "../../brand/index.ts";
import { InboxLink } from "./inbox-link.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { hrefOf } from "../../paths/index.ts";

const TEXT = {
  members: "Members",
  plan: "Plan",
  projects: "GitHub Projects",
  views: "Views",
} as const;

const PLAN = "#/plan";

interface SidebarViewsProps {
  readonly inbox: UnreadCounts;
  readonly members: ReadonlySet<Route["name"]>;
  readonly route: Route;
}

export function SidebarViews(props: SidebarViewsProps): ReactNode {
  const { route } = props;
  return (
    <NavList label={TEXT.views}>
      <InboxLink active={route.name === "inbox"} counts={props.inbox} />
      <NavLink
        active={props.members.has(route.name)}
        href={hrefOf({ name: "people" })}
        icon="people"
        label={TEXT.members}
        marked={false}
      />
      <NavLink active={route.name === "plan"} href={PLAN} icon="plan" label={TEXT.plan} marked={false} />
      <NavLink
        active={false}
        external
        href={GITHUB_PROJECTS_URL}
        icon="projects"
        label={TEXT.projects}
        marked={false}
      />
    </NavList>
  );
}
