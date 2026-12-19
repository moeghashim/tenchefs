import type { ChannelCreation } from "../../board/index.ts";
import { ChannelRows } from "./channel-rows.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { Looking } from "./use-unread-levels.ts";
import { NavHeading } from "../../design-system/layout.tsx";
import { NewChannel } from "./new-channel.tsx";
import { NewChannelButton } from "./new-channel-button.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { SidebarViews } from "./sidebar-views.tsx";
import { useMemo } from "react";
import { useSidebarCounts } from "./use-unread-levels.ts";

const TEXT = {
  channels: "Channels",
} as const;

const MEMBERS: ReadonlySet<Route["name"]> = new Set(["people", "agents", "profile", "roles", "role"]);

interface SidebarLinksProps {
  readonly creation: ChannelCreation;
  readonly keymap: Keymap;
  readonly route: Route;
  readonly unread: Looking["unread"];
  readonly me: string;
}

export type { SidebarLinksProps };

export function SidebarLinks(props: SidebarLinksProps): ReactNode {
  const { route } = props;
  const counts = useSidebarCounts({ me: props.me });
  const actions = useMemo(() => ({ keymap: props.keymap, unread: props.unread }), [props.keymap, props.unread]);
  return (
    <>
      <SidebarViews inbox={counts.inbox} members={MEMBERS} route={route} />
      <NavHeading label={TEXT.channels}>
        <NewChannelButton creation={props.creation} />
      </NavHeading>
      <ChannelRows actions={actions} route={route} counts={counts.channels} />
      <NewChannel creation={props.creation} keymap={props.keymap} />
    </>
  );
}
