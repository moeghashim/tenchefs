import { NONE, hasUnread } from "./unread-counts.ts";
import type { Unread, UnreadCounts } from "../../unread/index.ts";
import { hrefOf, locationOf } from "../../paths/index.ts";
import { openChannel, steppedTo } from "./channel-order.ts";
import type { Act } from "../../keymap/index.ts";
import type { BoardStore } from "../../board/index.ts";
import type { ChannelName } from "../../sdk/index.ts";
import { NO_COUNTS } from "../../unread/index.ts";
import type { SectionKeys } from "./section-keys.ts";
import type { Step } from "./channel-order.ts";
import { sectionOf } from "./sidebar-channels.ts";
import { subscribedChannels } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

interface ChannelKeys extends SectionKeys {
  readonly counts: ReadonlyMap<ChannelName, UnreadCounts>;
  readonly land: () => void;
  readonly order: readonly ChannelName[];
  readonly store: BoardStore;
  readonly unread: Unread;
}

function unreadIn(keys: ChannelKeys): (channel: ChannelName) => boolean {
  return (channel) => hasUnread(keys.counts.get(channel) ?? NO_COUNTS);
}

function opened(keys: ChannelKeys, channel: ChannelName): true {
  globalThis.location.hash = hrefOf({ channel, name: "channel" });
  keys.land();
  return true;
}

interface Stepping {
  readonly keys: ChannelKeys;
  readonly step: Step;
  readonly unreadOnly: boolean;
}

const NONE_LEFT = { false: "channelKeys.noOther", true: "channelKeys.noUnread" } as const;

function wantedBy({ keys, unreadOnly }: Stepping): (channel: ChannelName) => boolean {
  const unread = unreadIn(keys);
  return (channel) => !unreadOnly || unread(channel);
}

function stepTo(stepping: Stepping): Act {
  return () => {
    const { keys, step, unreadOnly } = stepping;
    const open = openChannel(locationOf(globalThis.location.hash).route);
    const channel = steppedTo({ open, order: keys.order, step, wanted: wantedBy(stepping) });
    if (channel === null) {
      keys.announce(textOf(NONE_LEFT[`${unreadOnly}`]));
      return true;
    }
    return opened(keys, channel);
  };
}

function rowChannel(keys: ChannelKeys, target: EventTarget | null): ChannelName | null {
  if (!(target instanceof HTMLAnchorElement)) {
    return null;
  }
  const href = target.getAttribute("href");
  return keys.order.find((channel) => hrefOf({ channel, name: "channel" }) === href) ?? null;
}

function markedRead(keys: ChannelKeys, channel: ChannelName | null): boolean {
  if (channel === null) {
    return false;
  }
  if (!unreadIn(keys)(channel)) {
    keys.announce(textOf("channelKeys.nothingUnread", { channel }));
    return true;
  }
  keys.unread.markChannelRead(channel);
  keys.announce(textOf("channelKeys.markedRead", { channel }));
  return true;
}

function markRead(keys: ChannelKeys): Act {
  return ({ target }) => markedRead(keys, rowChannel(keys, target));
}

function markShownRead(keys: ChannelKeys): Act {
  return () => markedRead(keys, openChannel(locationOf(globalThis.location.hash).route));
}

function subscriptionSaid(channel: ChannelName, subscribing: boolean): string {
  if (subscribing) {
    return textOf("channelKeys.subscribed", { channel });
  }
  return textOf("channelKeys.unsubscribed", { channel });
}

function toggleSubscription(keys: ChannelKeys): Act {
  return ({ target }) => {
    const channel = rowChannel(keys, target);
    const state = subscribedChannels(keys.store.snapshot());
    if (channel === null || state.status !== "loaded" || state.change.status === "changing") {
      return false;
    }
    const subscribing = !state.channels.includes(channel);
    keys.store.calls.setSubscribed(channel, subscribing, "channel-menu");
    keys.announce(subscriptionSaid(channel, subscribing));
    return true;
  };
}

function openSchedules(keys: ChannelKeys): Act {
  return ({ target }) => {
    const channel = rowChannel(keys, target);
    if (channel === null) {
      return false;
    }
    globalThis.location.hash = hrefOf({ channel, name: "schedules", selected: null });
    keys.land();
    return true;
  };
}

function moveToSection(keys: ChannelKeys): Act {
  return ({ target }) => {
    const channel = rowChannel(keys, target);
    if (channel === null) {
      return false;
    }
    if (keys.sections.length === NONE) {
      keys.announce(textOf("channelKeys.noSections"));
      return true;
    }
    keys.sectionEditing.openPlace(channel, sectionOf({ channel, sections: keys.sections }));
    return true;
  };
}

export { type ChannelKeys, markRead, markShownRead, moveToSection, openSchedules, stepTo, toggleSubscription };
