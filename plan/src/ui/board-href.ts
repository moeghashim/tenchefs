import type { MessageId } from "../../../app/modules/sdk/index.ts";

interface BoardThread {
  readonly channel: string;
  readonly id: MessageId;
}

const BOARD = "/#/";

function boardHref(path: string): string {
  return `${BOARD}${path}`;
}

function channelHref(name: string): string {
  return boardHref(`channels/${encodeURIComponent(name)}`);
}

function boardThreadHref(thread: BoardThread): string {
  return `${channelHref(thread.channel)}/threads/${String(thread.id)}`;
}

export { boardHref, boardThreadHref, channelHref };
