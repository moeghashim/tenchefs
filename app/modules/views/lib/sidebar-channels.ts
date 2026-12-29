import type { ChannelName, Section, SectionId } from "../../sdk/index.ts";
import type { ChannelsState } from "../../board/index.ts";
import { NO_COUNTS } from "../../unread/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { channelOrder } from "./channel-order.ts";
import { totalCounts } from "./unread-counts.ts";

interface ShownSection {
  readonly channels: readonly ChannelName[];
  readonly hidden: UnreadCounts;
  readonly section: Section;
}

interface SidebarChannels {
  readonly sections: readonly ShownSection[];
  readonly plain: readonly ChannelName[];
}

interface SidebarOf {
  readonly channels: ChannelsState;
  readonly counts: ReadonlyMap<ChannelName, UnreadCounts>;
  readonly sections: readonly Section[];
}

interface Showing extends Pick<SidebarOf, "counts"> {
  readonly order: readonly ChannelName[];
  readonly section: Section;
}

function shownSection({ counts, order, section }: Showing): ShownSection {
  const channels = order.filter((channel) => section.channels.includes(channel));
  if (section.collapsed) {
    return { channels: [], hidden: totalCounts(channels.map((channel) => counts.get(channel) ?? NO_COUNTS)), section };
  }
  return { channels, hidden: NO_COUNTS, section };
}

function sidebarChannels({ channels, counts, sections }: SidebarOf): SidebarChannels {
  const order = channelOrder(channels);
  const placed = new Set(sections.flatMap((section) => section.channels));
  return {
    plain: order.filter((channel) => !placed.has(channel)),
    sections: sections.map((section) => shownSection({ counts, order, section })),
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
