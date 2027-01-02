import type { ActionMenuParts, MenuChoice } from "../../design-system/messages.tsx";
import type { BoardCalls, SectionEditing, SubscriptionsState } from "../../board/index.ts";
import type { Unread, UnreadCounts } from "../../unread/index.ts";
import { useBoardStore, useSubscriptions } from "./use-board.ts";
import type { Keymap } from "../../keymap/index.ts";
import { hasUnread } from "./unread-counts.ts";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";
import { usePlacing } from "./use-sections.ts";

type ChannelName = Extract<SubscriptionsState, { readonly status: "loaded" }>["channels"][number];

interface ChannelActions {
  readonly sectionEditing: SectionEditing;
  readonly keymap: Keymap;
  readonly unread: Unread;
}

interface ChannelMenuOf extends ChannelActions {
  readonly channel: ChannelName;
  readonly counts: UnreadCounts;
}

interface SubscriptionOf {
  readonly channel: ChannelName;
  readonly keymap: Keymap;
  readonly state: SubscriptionsState;
  readonly setSubscribed: BoardCalls["setSubscribed"];
}

function wordsOf(subscribed: boolean): Pick<MenuChoice, "icon" | "label"> {
  if (subscribed) {
    return { icon: "unsubscribe", label: textOf("channelMenu.unsubscribe") };
  }
  return { icon: "subscribe", label: textOf("channelMenu.subscribe") };
}

function subscriptionChoices({ channel, keymap, setSubscribed, state }: SubscriptionOf): readonly MenuChoice[] {
  if (state.status !== "loaded") {
    return [];
  }
  const disabled = state.change.status === "changing";
  const subscribed = state.channels.includes(channel);
  function flip(): void {
    setSubscribed(channel, !subscribed, "channel-menu");
  }
  return [
    { ...wordsOf(subscribed), disabled, href: null, keys: keymap.shortcutOf("toggleSubscription"), onSelect: flip },
  ];
}

function useChannelMenu({ channel, counts, keymap, sectionEditing, unread }: ChannelMenuOf): ActionMenuParts {
  const { setSubscribed } = useBoardStore().calls;
  const state = useSubscriptions();
  const { movable, section } = usePlacing(channel);
  const unseen = hasUnread(counts);
  return useMemo(() => {
    function markRead(): void {
      unread.markChannelRead(channel);
    }
    return {
      choices: [
        {
          disabled: !unseen,
          href: null,
          icon: "mark-read",
          keys: keymap.shortcutOf("markChannelRead"),
          label: textOf("channelMenu.markRead"),
          onSelect: markRead,
        },
        ...subscriptionChoices({ channel, keymap, setSubscribed, state }),
        {
          href: hrefOf({ channel, name: "schedules", selected: null }),
          icon: "schedule",
          keys: keymap.shortcutOf("openSchedules"),
          label: textOf("channelMenu.schedules"),
          onSelect: null,
        },
        {
          disabled: !movable,
          href: null,
          icon: "move-to-section",
          keys: keymap.shortcutOf("moveToSection"),
          label: textOf("channelMenu.moveToSection"),
          onSelect: () => {
            sectionEditing.openPlace(channel, section);
          },
        },
      ],
      label: textOf("channelMenu.actions", { channel }),
    };
  }, [channel, keymap, movable, section, sectionEditing, setSubscribed, state, unread, unseen]);
}

export { type ChannelActions, useChannelMenu };
