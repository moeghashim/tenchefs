import type { ActionMenuParts, MenuChoice } from "../../design-system/messages.tsx";
import type { InboxItem, MessageId } from "../../sdk/index.ts";
import type { InboxRow } from "../../unread/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";

interface InboxRowActions {
  readonly markRead: (row: InboxRow) => void;
  readonly markUnread: (id: MessageId) => void;
  readonly shortcutOf: Keymap["shortcutOf"];
}

interface InboxRowMenuOf {
  readonly actions: InboxRowActions | null;
  readonly row: InboxRow;
  readonly unread: boolean;
}

function openHrefOf({ channel, message, parent }: InboxItem): string {
  if (message.kind === "reply") {
    return hrefOf({ channel: channel.name, message: message.id, name: "thread", thread: parent.id });
  }
  return hrefOf({ channel: channel.name, name: "channel" });
}

function oldestOf(row: InboxRow): InboxItem {
  let oldest = row.latest;
  for (const item of row.items) {
    if (item.message.id < oldest.message.id) {
      oldest = item;
    }
  }
  return oldest;
}

interface ReadChoiceOf extends InboxRowMenuOf {
  readonly actions: InboxRowActions;
}

function readChoice({ actions, row, unread }: ReadChoiceOf): MenuChoice {
  if (unread) {
    return {
      href: null,
      icon: "mark-read",
      keys: actions.shortcutOf("markRowRead"),
      label: textOf("inboxRowMenu.markRead"),
      onSelect: () => {
        actions.markRead(row);
      },
    };
  }
  return {
    href: null,
    icon: "mark-unread",
    keys: actions.shortcutOf("markRowUnread"),
    label: textOf("inboxRowMenu.markUnread"),
    onSelect: () => {
      actions.markUnread(oldestOf(row).message.id);
    },
  } as const;
}

function useInboxRowMenu({ actions, row, unread }: InboxRowMenuOf): ActionMenuParts | null {
  return useMemo(() => {
    if (actions === null) {
      return null;
    }
    return {
      choices: [
        readChoice({ actions, row, unread }),
        {
          href: openHrefOf(row.latest),
          icon: "open-in-channel",
          keys: actions.shortcutOf("openRow"),
          label: textOf("inboxRowMenu.open"),
          onSelect: null,
        },
      ],
      label: textOf("inboxRowMenu.label"),
    };
  }, [actions, row, unread]);
}

export { type InboxRowActions, useInboxRowMenu };
