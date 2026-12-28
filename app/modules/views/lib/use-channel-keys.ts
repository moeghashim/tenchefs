import { shownOrder, useSections, useSidebarChannels } from "./use-sections.ts";
import { useContext, useMemo } from "react";
import type { ChannelKeys } from "./channel-keys.ts";
import type { Keymap } from "../../keymap/index.ts";
import { LandingContext } from "../../landing/index.ts";
import type { Route } from "../../paths/index.ts";
import type { SectionEditing } from "../../board/index.ts";
import type { Unread } from "../../unread/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSidebarCounts } from "./use-unread-levels.ts";

interface SidebarKeys {
  readonly keymap: Keymap;
  readonly me: string;
  readonly route: Route;
  readonly sectionEditing: SectionEditing;
  readonly unread: Unread;
}

function useChannelKeys({ keymap, me, route, sectionEditing, unread }: SidebarKeys): ChannelKeys {
  const { announce } = keymap;
  const store = useBoardStore();
  const counts = useSidebarCounts({ me }).channels;
  const shown = useSidebarChannels({ counts, route });
  const sections = useSections();
  const land = useContext(LandingContext).ask;
  return useMemo(
    () => ({ announce, counts, land, order: shownOrder(shown), sectionEditing, sections, store, unread }),
    [announce, counts, land, sectionEditing, sections, shown, store, unread],
  );
}

export { type SidebarKeys, useChannelKeys };
