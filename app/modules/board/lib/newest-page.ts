import type { ChannelName, CookoutClient, ListMessagesResponse, TopLevelMessage } from "../../sdk/index.ts";
import { activityOf } from "./thread-order.ts";

const FIRST = 0;

type Page = Pick<ListMessagesResponse, "cursor" | "hasMore" | "messages" | "receipts">;

interface Paging {
  readonly client: Pick<CookoutClient, "listMessages">;
  readonly name: ChannelName;
  readonly pageSize: number;
}

interface Reaching {
  readonly paging: Paging;
  readonly reach: string | null;
  readonly page: Page;
}

function reached({ page, reach }: Omit<Reaching, "paging">): boolean {
  const leastActive = page.messages.at(FIRST);
  return reach === null || typeof leastActive !== "object" || activityOf(leastActive) <= reach;
}

async function reachingBack({ page, paging, reach }: Reaching): Promise<Page> {
  if (page.cursor === null || reached({ page, reach })) {
    return page;
  }
  const older = await paging.client.listMessages(paging.name, { cursor: page.cursor, limit: paging.pageSize });
  const further = await reachingBack({
    page: {
      ...older,
      messages: [...older.messages, ...page.messages],
      receipts: [...older.receipts, ...page.receipts],
    },
    paging,
    reach,
  });
  return further;
}

interface Since extends Paging {
  readonly shown: readonly TopLevelMessage[];
}

async function newestSince(paging: Since): Promise<Page> {
  const newest = await paging.client.listMessages(paging.name, { limit: paging.pageSize });
  const reach = paging.shown.map(activityOf).toSorted().at(FIRST) ?? null;
  const page = await reachingBack({ page: newest, paging, reach });
  return page;
}

export { newestSince };
