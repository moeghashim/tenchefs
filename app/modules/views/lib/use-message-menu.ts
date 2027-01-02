import type { Message, TopLevelMessage } from "../../sdk/index.ts";
import type { ReactionChoice, ThreadChoice, TitleChoice } from "../../design-system/messages.tsx";
import { copyLinkOf, copyTextOf } from "./message-copying.ts";
import { useContext, useMemo } from "react";
import type { Announce } from "./announcer.ts";
import { AnnounceContext } from "./announcer.ts";
import type { MessageMenu } from "../../unread/index.ts";
import { textOf } from "../../text/index.ts";
import { titleChoiceOf } from "./title-choice.ts";
import { useBoardStore } from "./use-board.ts";
import { useReactionChoices } from "./use-reactions.ts";

type Calls = ReturnType<typeof useBoardStore>["calls"];
type ThreadClosing = Pick<Calls, "close" | "reopen">;

interface MenuParts {
  readonly onMarkUnread: () => void;
  readonly onCopyLink: () => void;
  readonly onCopyText: () => void;
  readonly reactions: readonly ReactionChoice[];
  readonly thread: ThreadChoice | null;
  readonly title: TitleChoice | null;
  readonly onDelete: (() => void) | null;
}

interface MenuOf {
  readonly menu: MessageMenu;
  readonly me: string;
  readonly message: Message;
  readonly closing: ThreadClosing | null;
  readonly threadParent: TopLevelMessage | null;
  readonly titling: boolean;
}

type Reply = (names: readonly string[], message: Message) => void;

interface ReplyOf {
  readonly reply: Reply | null;
  readonly message: Message;
  readonly me: string;
}

interface ThreadChoiceOf {
  readonly closing: ThreadClosing | null;
  readonly message: TopLevelMessage | null;
  readonly announce: Announce;
}

function threadChoice({ announce, closing, message }: ThreadChoiceOf): ThreadChoice | null {
  if (closing === null || message === null) {
    return null;
  }
  const { id } = message;
  if ("closedAt" in message) {
    return {
      icon: "reopen",
      label: textOf("messageMenu.reopen"),
      name: textOf("messageMenu.reopenThread"),
      onSelect: () => {
        closing.reopen(id);
        announce(textOf("messageMenu.reopened"));
      },
    };
  }
  return {
    icon: "close",
    label: textOf("messageMenu.close"),
    name: textOf("messageMenu.closeThread"),
    onSelect: () => {
      closing.close(id);
      announce(textOf("messageMenu.closed"));
    },
  };
}

function threadOf(message: Message, threadParent: TopLevelMessage | null): TopLevelMessage | null {
  if (message.kind === "top-level") {
    return message;
  }
  return threadParent;
}

interface DeleteOf {
  readonly deletes: Pick<Calls, "askDelete">;
  readonly me: string;
  readonly message: Message;
}

function deleteOf({ deletes, me, message }: DeleteOf): (() => void) | null {
  if (message.author.name !== me) {
    return null;
  }
  return () => {
    deletes.askDelete(message);
  };
}

function useMessageMenu({ closing, me, menu, message, threadParent, titling }: MenuOf): MenuParts {
  const messageId = message.id;
  const announce = useContext(AnnounceContext);
  const reactions = useReactionChoices({ announce, me, message });
  const { calls } = useBoardStore();
  return useMemo(
    () => ({
      onCopyLink: copyLinkOf({ announce, message }),
      onCopyText: copyTextOf({ announce, message }),
      onDelete: deleteOf({ deletes: calls, me, message }),
      onMarkUnread: () => {
        menu.markUnread(messageId);
        announce(textOf("messageMenu.markedUnread"));
      },
      reactions,
      thread: threadChoice({ announce, closing, message: threadOf(message, threadParent) }),
      title: titleChoiceOf({ asking: calls, message, titling }),
    }),
    [announce, calls, closing, me, menu, message, messageId, reactions, threadParent, titling],
  );
}

function mentionsFor(message: Message, me: string): readonly string[] {
  if (message.author.name === me) {
    return message.mentions.filter((name) => name !== me);
  }
  return [message.author.name];
}

function useReplyAction({ me, message, reply }: ReplyOf): (() => void) | null {
  return useMemo(() => {
    if (reply === null) {
      return null;
    }
    return () => {
      reply(mentionsFor(message, me), message);
    };
  }, [me, message, reply]);
}

type MenuClosing = ThreadClosing | null;

export { copyingLink } from "./message-copying.ts";
export { type MenuClosing, type MenuOf as MessageMenuOf, type Reply, threadChoice, useMessageMenu, useReplyAction };
