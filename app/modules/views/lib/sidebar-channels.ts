import type { ChannelName, Section, SectionId } from "../../sdk/index.ts";
import type { ChannelsState } from "../../board/index.ts";
import { NO_COUNTS } from "../../unread/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { channelOrder } from "./channel-order.ts";
import { hasUnread } from "./unread-counts.ts";

interface ShownSection {
  readonly section: Section;
  readonly channels: readonly ChannelName[];
}

interface SidebarChannels {
  readonly sections: readonly ShownSection[];
  readonly plain: readonly ChannelName[];
}

interface SidebarOf {
  readonly channels: ChannelsState;
  readonly counts: ReadonlyMap<ChannelName, UnreadCounts>;
  readonly open: ChannelName | null;
  readonly sections: readonly Section[];
}

function sidebarChannels({ channels, counts, open, sections }: SidebarOf): SidebarChannels {
  const order = channelOrder(channels);
  const placed = new Set(sections.flatMap((section) => section.channels));
  function staysShown(channel: ChannelName): boolean {
    return channel === open || hasUnread(counts.get(channel) ?? NO_COUNTS);
  }
  return {
    plain: order.filter((channel) => !placed.has(channel)),
    sections: sections.map((section) => ({
      channels: order.filter(
        (channel) => section.channels.includes(channel) && (!section.collapsed || staysShown(channel)),
      ),
      section,
    })),
  };
}

function shownOrder(shown: SidebarChannels | null): readonly ChannelName[] {
  if (shown === null) {
    return [];
  }
  const { plain, sections } = shown;
  return [...sections.flatMap(({ channels }) => channels), ...plain];
}

interface PlacedIn {
  readonly channel: ChannelName;
  readonly sections: readonly Section[];
}

function sectionOf({ channel, sections }: PlacedIn): SectionId | null {
  const holding = sections.find((section) => section.channels.includes(channel)) ?? null;
  if (holding === null) {
    return null;
  }
  return holding.id;
}

export { type ShownSection, type SidebarChannels, sectionOf, shownOrder, sidebarChannels };
