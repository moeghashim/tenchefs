import { useCallback, useContext } from "react";
import { LandingContext } from "../../landing/index.ts";
import { NavDropZone } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import type { SectionId } from "../../sdk/index.ts";
import { isChannelName } from "../../channels/index.ts";
import { placedChannel } from "./placed-channel.ts";

const NO_SECTION = "none";

interface SectionDropZoneProps {
  readonly children: ReactNode;
  readonly editing: SectionEditing;
  readonly section: SectionId | null;
}

export function SectionDropZone(props: SectionDropZoneProps): ReactNode {
  const { editing, section } = props;
  const { watch } = useContext(LandingContext);
  const handleDropped = useCallback(
    (channel: string) => {
      if (isChannelName(channel)) {
        watch(placedChannel({ channel, section }));
        editing.place(channel, section);
      }
    },
    [editing, section, watch],
  );
  return (
    <NavDropZone onDropped={handleDropped} zone={String(section ?? NO_SECTION)}>
      {props.children}
    </NavDropZone>
  );
}
