import type { ChannelCreation, SectionEditing } from "../../board/index.ts";
import type { ComponentProps, ReactNode } from "react";
import type { Looking } from "./use-unread-levels.ts";
import { NewChannel } from "./new-channel.tsx";
import type { Route } from "../../paths/index.ts";
import { SectionDialogs } from "./section-dialogs.tsx";
import { SidebarChannelRows } from "./sidebar-channel-rows.tsx";
import { SidebarViews } from "./sidebar-views.tsx";
import { useMemo } from "react";
import { useSidebarCounts } from "./use-unread-levels.ts";

const MEMBERS: ReadonlySet<Route["name"]> = new Set(["people", "agents", "profile", "roles", "role"]);

interface SidebarLinksProps {
  readonly creation: ChannelCreation;
  readonly keymap: ComponentProps<typeof NewChannel>["keymap"];
  readonly route: Route;
  readonly sectionEditing: SectionEditing;
  readonly unread: Looking["unread"];
  readonly me: string;
}

export type { SidebarLinksProps };

export function SidebarLinks(props: SidebarLinksProps): ReactNode {
  const { route } = props;
  const counts = useSidebarCounts({ me: props.me });
  const { keymap, sectionEditing, unread } = props;
  const actions = useMemo(() => ({ keymap, sectionEditing, unread }), [keymap, sectionEditing, unread]);
  return (
    <>
      <SidebarViews inbox={counts.inbox} members={MEMBERS} route={route} />
      <SidebarChannelRows actions={actions} counts={counts.channels} creation={props.creation} route={route} />
      <SectionDialogs editing={sectionEditing} />
      <NewChannel creation={props.creation} keymap={props.keymap} />
    </>
  );
}
