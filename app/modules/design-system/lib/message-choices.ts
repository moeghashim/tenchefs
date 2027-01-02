import type { MenuChoice, MessageActionParts, MessageMenuParts, ThreadChoice } from "./menu-parts.ts";
import { useContext, useMemo } from "react";
import type { MessageItemParts } from "./message-parts.ts";
import { MessageKeys } from "./message-keys-parts.ts";
import type { MessageShortcuts } from "./message-keys-parts.ts";
import { textOf } from "../../text/index.ts";

interface ChoicesOf extends MessageActionParts {
  readonly menu: MessageMenuParts;
}

interface Keyed {
  readonly parts: MessageActionParts;
  readonly keys: MessageShortcuts;
}

function actionOf({ keys, parts }: Keyed): readonly MenuChoice[] {
  const { actionHref, actionLabel, onAction } = parts;
  if (actionHref !== null) {
    return [{ href: actionHref, icon: "reply", keys: keys.reply, label: actionLabel, onSelect: onAction }];
  }
  if (onAction === null) {
    return [];
  }
  return [{ href: null, icon: "reply", keys: keys.reply, label: actionLabel, onSelect: onAction }];
}

function openThreadOf({ keys, parts }: Keyed): readonly MenuChoice[] {
  if (parts.threadHref === null) {
    return [];
  }
  return [
    {
      href: parts.threadHref,
      icon: "open-thread",
      keys: keys.openThread,
      label: textOf("messageChoices.openThread"),
      onSelect: null,
    },
  ];
}

function firstOf(keyed: Keyed): readonly MenuChoice[] {
  return [...actionOf(keyed), ...openThreadOf(keyed)];
}

function reactionsOf({ reactions }: MessageMenuParts): readonly MenuChoice[] {
  return reactions.map((choice) => ({
    href: null,
    icon: "react",
    keys: choice.keys,
    label: textOf("messageChoices.reactWith", { symbol: choice.symbol }),
    onSelect: choice.onReact,
  }));
}

function titleOf(menu: MessageMenuParts, keys: MessageShortcuts): readonly MenuChoice[] {
  if (menu.title === null) {
    return [];
  }
  const { label, onSelect } = menu.title;
  return [{ href: null, icon: "edit-title", keys: keys.title, label, onSelect }];
}

function deleteOf(menu: MessageMenuParts, keys: MessageShortcuts): readonly MenuChoice[] {
  if (menu.onDelete === null) {
    return [];
  }
  return [
    { href: null, icon: "delete", keys: keys.delete, label: textOf("messageChoices.delete"), onSelect: menu.onDelete },
  ];
}

export function hoverThread(parts: Pick<MessageItemParts, "menu" | "threadOnHover">): ThreadChoice | null {
  if (!parts.threadOnHover) {
    return null;
  }
  return parts.menu.thread;
}

export function useMessageChoices({
  actionHref,
  actionLabel,
  menu,
  onAction,
  threadHref,
}: ChoicesOf): readonly MenuChoice[] {
  const keys = useContext(MessageKeys);
  return useMemo(
    () => [
      ...firstOf({ keys, parts: { actionHref, actionLabel, onAction, threadHref } }),
      ...reactionsOf(menu),
      {
        href: null,
        icon: "mark-unread",
        keys: keys.markUnread,
        label: textOf("messageChoices.markUnread"),
        onSelect: menu.onMarkUnread,
      },
      {
        href: null,
        icon: "copy-link",
        keys: keys.copyLink,
        label: textOf("messageChoices.copyLink"),
        onSelect: menu.onCopyLink,
      },
      {
        href: null,
        icon: "copy-text",
        keys: keys.copyText,
        label: textOf("messageChoices.copyText"),
        onSelect: menu.onCopyText,
      },
      ...titleOf(menu, keys),
      ...[menu.thread]
        .filter((choice) => choice !== null)
        .map(
          (choice): MenuChoice => ({
            href: null,
            icon: choice.icon,
            keys: keys.thread,
            label: choice.label,
            onSelect: choice.onSelect,
          }),
        ),
      ...deleteOf(menu, keys),
    ],
    [actionHref, actionLabel, keys, menu, onAction, threadHref],
  );
}
