import { Sidebar, SidebarBody, SidebarFooter } from "../../design-system/layout.tsx";
import type { Identity } from "../../sdk/index.ts";
import type { Layout } from "../../layout/index.ts";
import type { ReactNode } from "react";
import { SidebarLinks } from "./sidebar-links.tsx";
import type { SidebarLinksProps } from "./sidebar-links.tsx";
import { SidebarSettings } from "./sidebar-settings.tsx";
import { hrefOf } from "../../paths/index.ts";
import { sidebarEdge } from "./sidebar-edge.ts";
import { textOf } from "../../text/index.ts";
import { useSidebarState } from "./use-sidebar-state.ts";

const HOME = hrefOf({ name: "inbox", selected: null });

interface SidebarProps extends Pick<SidebarLinksProps, "creation" | "keymap" | "route" | "sectionEditing" | "unread"> {
  readonly identity: Identity;
  readonly layout: Layout;
  readonly onLogOut: () => void;
}

export function SidebarView(props: SidebarProps): ReactNode {
  const { layout } = props;
  const { handleFollow, state } = useSidebarState(layout);
  const handleLogOut = props.onLogOut;
  const handleToggleCollapsed = layout.toggleCollapsed;
  return (
    <Sidebar
      collapsed={state.collapsed}
      edge={sidebarEdge({ layout, width: state.sidebarWidth })}
      home={HOME}
      label={textOf("regions.sidebar")}
      onFollowHome={handleFollow}
      onToggleCollapsed={handleToggleCollapsed}
      open={state.sidebar}
      title={textOf("appShell.name")}
    >
      <SidebarBody onFollow={handleFollow}>
        <SidebarLinks
          creation={props.creation}
          keymap={props.keymap}
          me={props.identity.name}
          route={props.route}
          sectionEditing={props.sectionEditing}
          unread={props.unread}
        />
      </SidebarBody>
      <SidebarFooter>
        <SidebarSettings identity={props.identity} onLogOut={handleLogOut} route={props.route} />
      </SidebarFooter>
    </Sidebar>
  );
}
