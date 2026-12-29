import type { ChannelName, Section, SectionId } from "../../sdk/index.ts";
import { sectionOf, sidebarChannels } from "./sidebar-channels.ts";
import { useBoardStore, useChannels } from "./use-board.ts";
import { useMemo, useSyncExternalStore } from "react";
import type { SidebarChannels } from "./sidebar-channels.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { sectionList } from "../../board/index.ts";

const NONE = 0;
const NO_SECTIONS: readonly Section[] = [];

function useLoadedSections(): readonly Section[] | null {
  const store = useBoardStore();
  return useSyncExternalStore(store.subscribeShowing("sections"), () => sectionList(store.snapshot()));
}

function useSections(): readonly Section[] {
  return useLoadedSections() ?? NO_SECTIONS;
}

function useSidebarChannels(counts: ReadonlyMap<ChannelName, UnreadCounts>): SidebarChannels | null {
  const channels = useChannels();
  const sections = useLoadedSections();
  return useMemo(() => {
    if (channels.status === "loading" || sections === null) {
      return null;
    }
    return sidebarChannels({ channels, counts, sections });
  }, [channels, counts, sections]);
}

interface Placing {
  readonly movable: boolean;
  readonly section: SectionId | null;
}

function usePlacing(channel: ChannelName): Placing {
  const sections = useSections();
  return { movable: sections.length > NONE, section: sectionOf({ channel, sections }) };
}

export { shownOrder } from "./sidebar-channels.ts";
export { usePlacing, useSections, useSidebarChannels };
