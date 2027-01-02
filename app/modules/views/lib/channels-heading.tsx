import type { ChannelCreation, SectionEditing } from "../../board/index.ts";
import { NavHeading } from "../../design-system/layout.tsx";
import { NewChannelButton } from "./new-channel-button.tsx";
import { NewSectionButton } from "./new-section-button.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface ChannelsHeadingProps {
  readonly creation: ChannelCreation;
  readonly sectionEditing: SectionEditing;
}

export function ChannelsHeading(props: ChannelsHeadingProps): ReactNode {
  return (
    <NavHeading label={textOf("channelsHeading.channels")}>
      <NewSectionButton editing={props.sectionEditing} />
      <NewChannelButton creation={props.creation} />
    </NavHeading>
  );
}
