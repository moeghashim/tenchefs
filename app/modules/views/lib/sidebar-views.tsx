import { GITHUB_PROJECTS_LABEL, GITHUB_PROJECTS_URL } from "../../brand/index.ts";
import { NavLink, NavList } from "../../design-system/layout.tsx";
import { InboxLink } from "./inbox-link.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

const PLAN = "#/plan";

interface SidebarViewsProps {
  readonly inbox: UnreadCounts;
  readonly members: ReadonlySet<Route["name"]>;
  readonly route: Route;
}

export function SidebarViews(props: SidebarViewsProps): ReactNode {
  const { route } = props;
  return (
    <NavList label={textOf("sidebarLinks.views")}>
      <InboxLink active={route.name === "inbox"} counts={props.inbox} />
      <NavLink
        active={props.members.has(route.name)}
        href={hrefOf({ name: "people" })}
        icon="people"
        label={textOf("sidebarLinks.members")}
        marked={false}
      />
      <NavLink active={route.name === "plan"} href={PLAN} icon="plan" label={textOf("pageTitle.plan")} marked={false} />
      <NavLink
        active={false}
        external
        href={GITHUB_PROJECTS_URL}
        icon="projects"
        label={GITHUB_PROJECTS_LABEL}
        marked={false}
      />
    </NavList>
  );
}
