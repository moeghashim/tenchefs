import { Array as Arr, pipe } from "effect";
import { NavLink } from "./nav-link.tsx";
import type { ReactNode } from "react";
import type { Route } from "../route.ts";
import { SideSection } from "./side-section.tsx";
import { channelHref } from "../route.ts";

interface SidebarChannelsProps {
  readonly channels: readonly string[];
  readonly route: Route;
}

const TEXT = { label: "Channels, one for each building block" } as const;

function openChannel(route: Route): string {
  if (route.page === "channel") {
    return route.channel;
  }
  return "";
}

export function SidebarChannels(props: SidebarChannelsProps): ReactNode {
  const open = openChannel(props.route);
  return (
    <SideSection label={TEXT.label}>
      {pipe(
        props.channels,
        Arr.map((channel) => (
          <NavLink current={channel === open} href={channelHref(channel)} key={channel} label={`# ${channel}`} />
        )),
      )}
    </SideSection>
  );
}
