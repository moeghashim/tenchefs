import { Array as Arr, Effect, String as Str, pipe } from "effect";
import type { Card, Post } from "./cards.ts";
import type { CookoutClient, InboxItem, Message, MessageId } from "../../app/modules/sdk/index.ts";
import { threadHref } from "./selection.ts";

type BoardFailed = "board-failed";

interface Thread {
  readonly channel: string;
  readonly title: string;
  readonly posts: readonly Post[];
}

interface ThreadRead {
  readonly client: CookoutClient;
  readonly id: MessageId;
}

const TITLE_LENGTH = 90;

const START = 0;

function firstLine(text: string): string {
  return Str.slice(START, TITLE_LENGTH)(Arr.headNonEmpty(Str.split(text, "\n")));
}

function cardOf(item: InboxItem): Card {
  const channel = item.channel.name;
  return {
    column: "waiting",
    href: threadHref(item.parent.id),
    key: `thread-${String(item.parent.id)}`,
    meta: `#${channel} · @${item.message.author.name}`,
    title: item.parent.title ?? firstLine(item.parent.text),
  };
}

function postOf(message: Message): Post {
  return {
    at: message.createdAt,
    author: message.author.name,
    key: `message-${String(message.id)}`,
    text: message.text,
  };
}

function called<Value>(run: () => Promise<Value>): Effect.Effect<Value, BoardFailed> {
  return Effect.tryPromise({ catch: (): BoardFailed => "board-failed", try: run });
}

function readWaiting(client: CookoutClient): Effect.Effect<readonly Card[], BoardFailed> {
  return Effect.map(called(client.inbox), ({ items }) =>
    pipe(
      items,
      Arr.map(cardOf),
      Arr.dedupeWith((one, other) => one.key === other.key),
    ),
  );
}

function readChannels(client: CookoutClient): Effect.Effect<readonly string[], BoardFailed> {
  return Effect.map(called(client.listChannels), ({ channels }) =>
    pipe(
      channels,
      Arr.map((channel) => channel.name),
    ),
  );
}

function readThread({ client, id }: ThreadRead): Effect.Effect<Thread, BoardFailed> {
  return Effect.map(called(client.getThread.bind(client, id)), (thread) => ({
    channel: thread.parent.channel,
    posts: pipe(thread.replies, Arr.map(postOf), Arr.prepend(postOf(thread.parent))),
    title: thread.parent.title ?? firstLine(thread.parent.text),
  }));
}

export type { BoardFailed, Thread };
export { readChannels, readThread, readWaiting };
