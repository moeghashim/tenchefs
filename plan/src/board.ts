import { Array as Arr, Effect, String as Str, pipe } from "effect";
import type { CookoutClient, InboxItem } from "../../app/modules/sdk/index.ts";
import type { Card } from "./cards.ts";

type BoardFailed = "board-failed";

const TITLE_LENGTH = 90;

const START = 0;

function titleOf({ parent }: InboxItem): string {
  return parent.title ?? Str.slice(START, TITLE_LENGTH)(Arr.headNonEmpty(Str.split(parent.text, "\n")));
}

function cardOf(item: InboxItem): Card {
  const channel = item.channel.name;
  return {
    column: "waiting",
    href: `/#/channels/${channel}/threads/${String(item.parent.id)}`,
    key: `thread-${String(item.parent.id)}`,
    meta: `#${channel} · @${item.message.author.name}`,
    title: titleOf(item),
  };
}

function readWaiting(client: CookoutClient): Effect.Effect<readonly Card[], BoardFailed> {
  return Effect.map(Effect.tryPromise({ catch: (): BoardFailed => "board-failed", try: client.inbox }), ({ items }) =>
    pipe(
      items,
      Arr.map(cardOf),
      Arr.dedupeWith((one, other) => one.key === other.key),
    ),
  );
}

export type { BoardFailed };
export { readWaiting };
