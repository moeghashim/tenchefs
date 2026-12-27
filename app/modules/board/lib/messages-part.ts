import type { ChannelPages, PagesOptions } from "./channel-pages.ts";
import type { CookoutClient, CookoutEvent, InboxItem } from "../../sdk/index.ts";
import type { SummariesClient, ThreadSummaries } from "./thread-summaries.ts";
import { createHeld, createQueues } from "./messages-held.ts";
import { messagesOfItems, withFresh, withSearched } from "./messages-table.ts";
import type { MessagesHeld } from "./messages-table.ts";
import type { SearchAnswer } from "../../search/web.ts";
import type { Threads } from "./threads-part.ts";
import type { ThreadsClient } from "./thread-reads.ts";
import { createChannelPages } from "./channel-pages.ts";
import { createThreadSummaries } from "./thread-summaries.ts";
import { createThreads } from "./threads-part.ts";

type MessagesClient = PagesOptions["client"] & ThreadsClient & SummariesClient & Pick<CookoutClient, "listMessages">;

interface MessagesPart {
  readonly state: () => MessagesHeld;
  readonly pages: ChannelPages;
  readonly threads: Threads;
  readonly summaries: ThreadSummaries;
  readonly apply: (event: CookoutEvent) => void;
  readonly back: () => void;
  readonly keepItems: <Value>(keeping: KeepingItems<Value>) => Promise<Value>;
  readonly keepResults: (asked: Promise<SearchAnswer>) => Promise<SearchAnswer>;
}

interface KeepingItems<Value> {
  readonly asked: Promise<Value>;
  readonly items: (value: Value) => readonly InboxItem[];
}

interface MessagesOptions {
  readonly client: MessagesClient;
  readonly pageSize: number;
  readonly changed: () => void;
}

function createMessagesPart({ changed, client, pageSize }: MessagesOptions): MessagesPart {
  const held = createHeld(changed);
  const queues = createQueues();
  const pages = createChannelPages({ client, held, pageSize, queues });
  const threads = createThreads({ client, held, queues });
  const summaries = createThreadSummaries({ client, held, queues });
  return {
    apply: (event) => {
      held.heard(event);
    },
    back: () => {
      pages.back();
      threads.back();
      summaries.back();
    },
    keepItems: async ({ asked, items }) => {
      const value = await held.readInto({
        change: (current, read) =>
          withFresh({ fresh: { messages: messagesOfItems(items(read)), receipts: [] }, held: current }),
        request: async () => {
          const read = await asked;
          return read;
        },
      });
      return value;
    },
    keepResults: async (asked) => {
      const answer = await held.readInto({
        change: (current, read: SearchAnswer) => {
          if ("refusal" in read) {
            return current;
          }
          return withSearched({ held: current, results: read.page.results });
        },
        request: async () => {
          const read = await asked;
          return read;
        },
      });
      return answer;
    },
    pages,
    state: held.current,
    summaries,
    threads,
  };
}

export { type MessagesClient, type MessagesPart, createMessagesPart };
