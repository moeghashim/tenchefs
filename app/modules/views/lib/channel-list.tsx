import type { ChannelActions } from "./use-channel-menu.ts";
import type { ChannelName } from "../../sdk/index.ts";
import { ChannelRow } from "./channel-row.tsx";
import { NO_COUNTS } from "../../unread/index.ts";
import { NavList } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { openChannel } from "./channel-order.ts";

interface ChannelListProps {
  readonly actions: ChannelActions;
  readonly channels: readonly ChannelName[];
  readonly label: string;
  readonly route: Route;
  readonly counts: ReadonlyMap<ChannelName, UnreadCounts>;
}

export function ChannelList(props: ChannelListProps): ReactNode {
  const { counts } = props;
  const open = openChannel(props.route);
  return (
    <NavList label={props.label}>
      {props.channels.map((channel) => (
        <ChannelRow
          actions={props.actions}
          channel={channel}
          counts={counts.get(channel) ?? NO_COUNTS}
          key={channel}
          open={open === channel}
        />
      ))}
    </NavList>
  );
}
