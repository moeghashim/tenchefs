import type { ChannelDeleting, ChannelMessagesState } from "../../board/index.ts";
import { countedText, textOf } from "../../text/index.ts";

import type { ChannelName } from "../../sdk/index.ts";

type LoadedPage = Extract<ChannelMessagesState, { readonly status: "loaded" }>;

function titleOf(channel: ChannelName): string {
  return textOf("channelDelete.title", { channel });
}

interface Deleted {
  readonly channel: ChannelName;
  readonly page: LoadedPage;
}

function bodyOf(deleted: Deleted): string {
  const { channel, page } = deleted;
  const count = page.messages.filter((message) => !page.deleted.has(message.id)).length;
  const threads = countedText({ count, key: "channelDelete.threads" });
  if (page.hasMore) {
    return textOf("channelDelete.bodyMore", { channel, threads });
  }
  return textOf("channelDelete.body", { channel, threads });
}

function refusalWords(deleting: ChannelDeleting): string | null {
  if (deleting.refusal === null) {
    return null;
  }
  return textOf("channelDelete.failed", { message: deleting.refusal.message });
}

export { bodyOf, refusalWords, titleOf };
