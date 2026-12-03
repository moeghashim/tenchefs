import type { ChannelDeleting, ChannelMessagesState } from "../../board/index.ts";

import type { ChannelName } from "../../sdk/index.ts";

type LoadedPage = Extract<ChannelMessagesState, { readonly status: "loaded" }>;

const ONE = 1;

const CHANNEL_DELETE_TEXT = {
  ask: "Delete channel",
  confirm: "Delete channel",
  failed: "Couldn't delete it.",
} as const;

function restorableOf(channel: ChannelName): string {
  return `#${channel} and its threads are hidden from everyone, and an admin can restore it with cookout channel restore ${channel}.`;
}

function titleOf(channel: ChannelName): string {
  return `Delete #${channel}?`;
}

function threadsOf(count: number): string {
  if (count === ONE) {
    return "1 thread";
  }
  return `${String(count)} threads`;
}

interface Deleted {
  readonly channel: ChannelName;
  readonly page: LoadedPage;
}

function bodyOf(deleted: Deleted): string {
  const { channel, page } = deleted;
  const count = page.messages.filter((message) => !page.deleted.has(message.id)).length;
  if (page.hasMore) {
    return `It has more than ${threadsOf(count)}, and they're all deleted with it. ${restorableOf(channel)}`;
  }
  return `It has ${threadsOf(count)}, and they're deleted with it. ${restorableOf(channel)}`;
}

function refusalWords(deleting: ChannelDeleting): string | null {
  if (deleting.refusal === null) {
    return null;
  }
  return `${CHANNEL_DELETE_TEXT.failed} ${deleting.refusal.message}`;
}

export { CHANNEL_DELETE_TEXT, bodyOf, refusalWords, titleOf };
