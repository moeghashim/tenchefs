import type { MessageId } from "../../../app/modules/sdk/index.ts";

interface BoardThread {
  readonly channel: string;
  readonly id: MessageId;
}

function boardThreadHref(thread: BoardThread): string {
  return `#/channels/${encodeURIComponent(thread.channel)}/threads/${String(thread.id)}`;
}

export { boardThreadHref };
