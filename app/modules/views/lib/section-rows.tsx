import type { ChannelActions } from "./use-channel-menu.ts";
import { ChannelList } from "./channel-list.tsx";
import type { ChannelName } from "../../sdk/index.ts";
import { Fragment } from "react";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { SectionHeader } from "./section-header.tsx";
import type { ShownSection } from "./sidebar-channels.ts";
import type { UnreadCounts } from "../../unread/index.ts";

interface SectionRowsProps {
  readonly actions: ChannelActions;
  readonly counts: ReadonlyMap<ChannelName, UnreadCounts>;
  readonly route: Route;
  readonly sections: readonly ShownSection[];
}

export type { SectionRowsProps };

export function SectionRows(props: SectionRowsProps): ReactNode {
  return props.sections.map(({ channels, section }) => (
    <Fragment key={section.id}>
      <SectionHeader actions={props.actions} section={section} />
      <ChannelList
        actions={props.actions}
        channels={channels}
        counts={props.counts}
        label={section.name}
        route={props.route}
      />
    </Fragment>
  ));
}
