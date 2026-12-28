import type { ChannelCreation } from "../../board/index.ts";
import { ChannelRows } from "./channel-rows.tsx";
import { ChannelsHeading } from "./channels-heading.tsx";
import type { ReactNode } from "react";
import { SectionRows } from "./section-rows.tsx";
import type { SectionRowsProps } from "./section-rows.tsx";
import { useSidebarChannels } from "./use-sections.ts";

const LOADING = { plain: null, sections: [] } as const;

interface SidebarChannelRowsProps extends Omit<SectionRowsProps, "sections"> {
  readonly creation: ChannelCreation;
}

export function SidebarChannelRows(props: SidebarChannelRowsProps): ReactNode {
  const { actions, counts, route } = props;
  const { plain, sections } = useSidebarChannels({ counts, route }) ?? LOADING;
  return (
    <>
      <SectionRows actions={actions} counts={counts} route={route} sections={sections} />
      <ChannelsHeading creation={props.creation} sectionEditing={actions.sectionEditing} />
      <ChannelRows actions={actions} counts={counts} plain={plain} route={route} />
    </>
  );
}
