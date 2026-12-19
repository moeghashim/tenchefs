import { Array as Arr, Option } from "effect";
import type {
  ListMessagesResponse,
  ListOpenThreadsResponse,
  Message,
  MessageResponse,
  OpenThread,
  ReactionsResponse,
  ThreadResponse,
  TopLevelMessage,
  TopLevelMessageResponse,
} from "../../../messages/index.ts";
import { oneLine, table, timeText } from "./text-shapes.ts";
import type { Column } from "./text-shapes.ts";
import type { DeletedMessageResponse } from "../../../messages/client.ts";
import type { SearchResponse } from "../../../search/index.ts";
import { reactionSymbols } from "../../../messages/index.ts";

type Page = Pick<ListMessagesResponse, "cursor" | "hasMore">;

const idColumn: Column<Message> = { cell: ({ id }) => String(id), header: "ID" };
const authorColumn: Column<Message> = { cell: ({ author }) => `@${author.name}`, header: "AUTHOR" };
const textColumn: Column<Message> = { cell: ({ text }) => oneLine(text), header: "TEXT" };
const channelColumn: Column<Message> = { cell: ({ channel }) => `#${channel}`, header: "CHANNEL" };

const openThreadColumns: readonly Column<OpenThread>[] = [
  { cell: ({ message }) => idColumn.cell(message), header: "THREAD" },
  { cell: ({ message }) => channelColumn.cell(message), header: "CHANNEL" },
  { cell: ({ lastActivityAt }) => timeText(lastActivityAt), header: "LAST ACTIVITY" },
  {
    cell: ({ message }) => oneLine(Option.getOrElse(Option.fromUndefinedOr(message.title), () => message.text)),
    header: "TEXT",
  },
];

function withMore(shown: string, { cursor, hasMore }: Page): string {
  if (hasMore && cursor !== null) {
    return `${shown}\nMore: --cursor ${cursor}`;
  }
  return shown;
}

function messageBlock(message: Message): string {
  const heading = `@${message.author.name}  ${timeText(message.createdAt)}  (msg ${String(message.id)})`;
  return `${heading}\n${message.text}`;
}

function closedNote({ closedBy }: TopLevelMessage): string {
  return Option.match(Option.fromUndefinedOr(closedBy), {
    onNone: () => "",
    onSome: (name) => `, closed by @${name}`,
  });
}

function threadText({ parent, replies }: ThreadResponse): string {
  const heading = `#${parent.channel} thread ${String(parent.id)}${closedNote(parent)}`;
  const title = Option.toArray(Option.fromUndefinedOr(parent.title));
  const messages = Arr.map([parent, ...replies], messageBlock);
  return Arr.join([heading, ...title, "", Arr.join(messages, "\n\n")], "\n");
}

function messagesText(page: ListMessagesResponse): string {
  const replies: Column<TopLevelMessage> = { cell: ({ replyCount }) => String(replyCount), header: "REPLIES" };
  const shown = table<TopLevelMessage>({
    columns: [idColumn, authorColumn, replies, textColumn],
    empty: "No messages.",
    rows: page.messages,
  });
  return withMore(shown, page);
}

function openThreadsText(page: ListOpenThreadsResponse): string {
  const shown = table({ columns: openThreadColumns, empty: "No open threads.", rows: page.threads });
  return withMore(shown, page);
}

function searchText(page: SearchResponse): string {
  const shown = table<Message>({
    columns: [idColumn, channelColumn, authorColumn, textColumn],
    empty: "No messages match.",
    rows: Arr.map(page.results, ({ message }) => message),
  });
  return withMore(shown, page);
}

function unknownNote(unknownMentions: readonly string[]): string {
  if (!Arr.isReadonlyArrayNonEmpty(unknownMentions)) {
    return "";
  }
  const names = Arr.map(unknownMentions, (name) => `@${name}`);
  return ` No identity is called ${Arr.join(names, ", ")}.`;
}

function postedText({ message, unknownMentions }: MessageResponse): string {
  const unknown = unknownNote(unknownMentions);
  if (message.kind === "reply") {
    return `Replied in thread ${String(message.replyTo)} of #${message.channel} (msg ${String(message.id)}).${unknown}`;
  }
  return `Posted msg ${String(message.id)} in #${message.channel}.${unknown}`;
}

function deletedText({ message }: DeletedMessageResponse): string {
  return `Deleted msg ${String(message.id)}:\n${messageBlock(message)}`;
}

function threadChanged(done: string): (changed: TopLevelMessageResponse) => string {
  return ({ message }) => `${done} thread ${String(message.id)} in #${message.channel}.`;
}

function titledText({ message }: TopLevelMessageResponse): string {
  return Option.match(Option.fromUndefinedOr(message.title), {
    onNone: () => `Thread ${String(message.id)} has no title now.`,
    onSome: (title) => `Thread ${String(message.id)} is titled: ${title}`,
  });
}

function reactionsText({ messageId, reactions }: ReactionsResponse): string {
  const counts = Arr.map(reactions, ({ count, reaction }) => `${reactionSymbols[reaction]} ${String(count)}`);
  if (!Arr.isReadonlyArrayNonEmpty(counts)) {
    return `Msg ${String(messageId)} has no reactions.`;
  }
  return `Msg ${String(messageId)}: ${Arr.join(counts, "  ")}`;
}

export {
  deletedText,
  messagesText,
  openThreadsText,
  postedText,
  reactionsText,
  searchText,
  threadChanged,
  threadText,
  titledText,
};
