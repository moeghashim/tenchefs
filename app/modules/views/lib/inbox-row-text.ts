import type { InboxItem } from "../../sdk/index.ts";
import type { UnreadWhy } from "../../unread/index.ts";
import { plainTextOf } from "./markdown-plain-text.ts";
import { reactionSymbols } from "../../messages/index.ts";
import { textOf } from "../../text/index.ts";

const CONTEXT_LENGTH = 70;
const START = 0;
const ELLIPSIS = 1;

function contextOf(item: InboxItem): string | null {
  if (typeof item.parent.title === "string") {
    return item.parent.title;
  }
  if (item.message.kind !== "reply") {
    return null;
  }
  const text = plainTextOf(item.parent.text);
  if (text.length <= CONTEXT_LENGTH) {
    return text;
  }
  return `${text.slice(START, CONTEXT_LENGTH - ELLIPSIS)}…`;
}

interface TitleShown {
  readonly heading: string | null;
  readonly context: string | null;
}

interface TitleOf {
  readonly forYou: boolean;
  readonly item: InboxItem;
}

function titleOf({ forYou, item }: TitleOf): TitleShown {
  if (forYou && typeof item.parent.title === "string") {
    return { context: null, heading: item.parent.title };
  }
  return { context: contextOf(item), heading: null };
}

const WHY_TEXT = {
  "followed-thread": "inboxRowText.followed",
  "mentioned-you": "inboxRowText.mentioned",
  "replied-to-you": "inboxRowText.replied",
} as const;

function reactedText({ newReactions = [] }: InboxItem): string {
  return newReactions
    .map((reaction) =>
      textOf("inboxRowText.reacted", { name: reaction.identity, symbol: reactionSymbols[reaction.reaction] }),
    )
    .join(", ");
}

interface WhyOf {
  readonly why: UnreadWhy;
  readonly item: InboxItem;
}

function whyText({ item, why }: WhyOf): string {
  if (why === "reacted") {
    return reactedText(item);
  }
  if (why === "subscribed-channel") {
    return textOf("inboxRowText.newIn", { name: item.channel.name });
  }
  if (why === "mentioned-you" && typeof item.via === "string") {
    return textOf("inboxRowText.mentionedVia", { role: item.via });
  }
  return textOf(WHY_TEXT[why]);
}

export { titleOf, whyText };
