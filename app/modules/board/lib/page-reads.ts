import type { ChannelName, CookoutClient, ListMessagesQuery, MessageId, TopLevelMessage } from "../../sdk/index.ts";
import { NOTHING_DELETED, withDeletedKept } from "./message-deletions.ts";
import { withEntry, withFresh } from "./messages-table.ts";
import type { Held } from "./messages-held.ts";
import { LOADING } from "./message-states.ts";
import type { MessagesHeld } from "./messages-table.ts";
import type { PageLoaded } from "./message-states.ts";
import { failure } from "./failure.ts";
import { newestSince } from "./newest-page.ts";

type PagesClient = Pick<CookoutClient, "ack" | "callCommand" | "createMessage" | "listMessages">;

interface PageAt {
  readonly held: Held;
  readonly client: PagesClient;
  readonly name: ChannelName;
  readonly pageSize: number;
}

interface FirstPage {
  readonly hasMore: boolean;
  readonly messages: readonly TopLevelMessage[];
  readonly cursor: string | null;
}

type PageChange = (page: PageLoaded) => PageLoaded;

interface PageOps {
  readonly loaded: () => PageLoaded | null;
  readonly update: (change: PageChange) => void;
  readonly changed: (change: PageChange) => (held: MessagesHeld) => MessagesHeld;
  readonly ack: (id: MessageId) => Promise<void>;
  readonly loadNewest: () => Promise<void>;
  readonly reloadNewest: () => Promise<void>;
  readonly loadOlder: () => Promise<void>;
}

function idsOf(messages: readonly TopLevelMessage[]): readonly MessageId[] {
  return messages.map((message) => message.id);
}

function shownIn(held: MessagesHeld, page: PageLoaded): readonly TopLevelMessage[] {
  return page.ids
    .map((id) => held.table.get(id))
    .filter((message) => typeof message === "object" && message.kind === "top-level");
}

function loadedIn(held: MessagesHeld, name: ChannelName): PageLoaded | null {
  const page = held.pages.get(name) ?? LOADING;
  if (page.status !== "loaded") {
    return null;
  }
  return page;
}

function firstPage(page: FirstPage): PageLoaded {
  return {
    call: { status: "idle" },
    callData: "",
    cursor: page.cursor,
    deleted: NOTHING_DELETED,
    expanded: new Map(),
    hasMore: page.hasMore,
    ids: idsOf(page.messages),
    older: { status: "idle" },
    post: { status: "idle" },
    read: { status: "none" },
    status: "loaded",
  };
}

function withFirst(page: PageLoaded, read: FirstPage): PageLoaded {
  const ids = withDeletedKept({ before: page.ids, deleted: page.deleted, read: idsOf(read.messages) });
  return { ...page, cursor: read.cursor, hasMore: read.hasMore, ids, older: { status: "idle" } };
}

function changedIn(at: PageAt): PageOps["changed"] {
  return (change) => (held) => {
    const page = loadedIn(held, at.name);
    if (page === null) {
      return held;
    }
    return { ...held, pages: withEntry({ key: at.name, map: held.pages, value: change(page) }) };
  };
}

function acking(at: PageAt, update: PageOps["update"]): PageOps["ack"] {
  return async (id) => {
    update((page) => ({ ...page, read: { status: "acking" } }));
    try {
      const { readPosition } = await at.client.ack(id);
      update((page) => ({ ...page, read: { readPosition, status: "acked" } }));
    } catch (error: unknown) {
      update((page) => ({ ...page, read: failure(error) }));
    }
  };
}

interface Base {
  readonly at: PageAt;
  readonly loaded: PageOps["loaded"];
  readonly update: PageOps["update"];
  readonly changed: PageOps["changed"];
  readonly ack: PageOps["ack"];
}

function failedIn(at: PageAt, error: unknown): void {
  const held = at.held.current();
  at.held.put({ ...held, pages: withEntry({ key: at.name, map: held.pages, value: failure(error) }) });
}

async function loadNewestOf(base: Base): Promise<void> {
  const { at } = base;
  try {
    await at.held.readInto({
      change: (held, read) => ({
        ...withFresh({ fresh: read, held }),
        pages: withEntry({ key: at.name, map: held.pages, value: firstPage(read) }),
      }),
      request: async () => {
        const read = await at.client.listMessages(at.name, { limit: at.pageSize });
        return read;
      },
    });
  } catch (error: unknown) {
    failedIn(at, error);
  }
}

async function reloadNewestOf(base: Base): Promise<void> {
  const shown = base.loaded();
  if (shown === null) {
    await loadNewestOf(base);
    return;
  }
  const { at } = base;
  try {
    await at.held.readInto({
      change: (held, read) => base.changed((loaded) => withFirst(loaded, read))(withFresh({ fresh: read, held })),
      request: async () => {
        const read = await newestSince({ ...at, shown: shownIn(at.held.current(), shown) });
        return read;
      },
    });
  } catch (error: unknown) {
    base.update((page) => ({ ...page, read: failure(error) }));
  }
}

function olderQuery(at: PageAt, shown: PageLoaded | null): ListMessagesQuery | null {
  if (shown === null || !shown.hasMore) {
    return null;
  }
  return { limit: at.pageSize, ...(shown.cursor !== null && { cursor: shown.cursor }) };
}

async function loadOlderOf(base: Base): Promise<void> {
  const { at } = base;
  const query = olderQuery(at, base.loaded());
  if (query === null) {
    return;
  }
  base.update((page) => ({ ...page, older: { status: "loading" } }));
  try {
    await at.held.readInto({
      change: (held, read) =>
        base.changed((page) => ({
          ...page,
          cursor: read.cursor,
          hasMore: read.hasMore,
          ids: [...idsOf(read.messages), ...page.ids],
          older: { status: "idle" },
        }))(withFresh({ fresh: read, held })),
      request: async () => {
        const read = await at.client.listMessages(at.name, query);
        return read;
      },
    });
  } catch (error: unknown) {
    base.update((page) => ({ ...page, older: failure(error) }));
  }
}

function pageOps(at: PageAt): PageOps {
  function loaded(): PageLoaded | null {
    return loadedIn(at.held.current(), at.name);
  }
  const changed = changedIn(at);
  function update(change: PageChange): void {
    const held = at.held.current();
    const next = changed(change)(held);
    at.held.put(next);
  }
  const base: Base = { ack: acking(at, update), at, changed, loaded, update };
  return {
    ...base,
    loadNewest: async () => {
      await loadNewestOf(base);
    },
    loadOlder: async () => {
      await loadOlderOf(base);
    },
    reloadNewest: async () => {
      await reloadNewestOf(base);
    },
  };
}

export { type PageAt, type PageOps, type PagesClient, pageOps };
