import type { ChannelActions } from "./use-channel-menu.ts";
import { ChannelList } from "./channel-list.tsx";
import type { ChannelName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { SectionDropZone } from "./section-drop-zone.tsx";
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
  return props.sections.map(({ channels, hidden, section }) => (
    <SectionDropZone editing={props.actions.sectionEditing} key={section.id} section={section.id}>
      <SectionHeader actions={props.actions} hidden={hidden} section={section} />
      <ChannelList
        actions={props.actions}
        channels={channels}
        counts={props.counts}
        label={section.name}
        route={props.route}
      />
    </SectionDropZone>
  ));
}
