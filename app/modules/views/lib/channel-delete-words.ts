import type { ChannelDeleting, ChannelMessagesState } from "../../board/index.ts";

import type { ChannelName } from "../../sdk/index.ts";

type LoadedPage = Extract<ChannelMessagesState, { readonly status: "loaded" }>;

const ONE = 1;

const CHANNEL_DELETE_TEXT = {
  ask: "Delete channel",
  confirm: "Delete channel",
  failed: "Couldn't delete it.",
  undone: "This can't be undone.",
} as const;

function titleOf(channel: ChannelName): string {
  return `Delete #${channel}?`;
}

function threadsOf(count: number): string {
  if (count === ONE) {
    return "1 thread";
  }
  return `${String(count)} threads`;
}

function bodyOf(page: LoadedPage): string {
  const count = page.messages.filter((message) => !page.deleted.has(message.id)).length;
  if (page.hasMore) {
    return `It has more than ${threadsOf(count)}, and they're all deleted with it. ${CHANNEL_DELETE_TEXT.undone}`;
  }
  return `It has ${threadsOf(count)}, and they're deleted with it. ${CHANNEL_DELETE_TEXT.undone}`;
}

function refusalWords(deleting: ChannelDeleting): string | null {
  if (deleting.refusal === null) {
    return null;
  }
  return `${CHANNEL_DELETE_TEXT.failed} ${deleting.refusal.message}`;
}

export { CHANNEL_DELETE_TEXT, bodyOf, refusalWords, titleOf };
