import { countedText, textOf } from "../../text/index.ts";
import type { ChannelName } from "../../sdk/index.ts";
import type { ThreadMessagesState } from "../../board/index.ts";

const NO_REPLIES = 0;

interface ThreadHeading {
  readonly title: string | null;
  readonly detail: string;
}

function detailOf(channel: ChannelName, replyCount: number): string {
  if (replyCount === NO_REPLIES) {
    return textOf("threadHeading.noReplies", { channel });
  }
  return textOf("threadHeading.replies", {
    channel,
    replies: countedText({ count: replyCount, key: "replies.replies" }),
  });
}

interface HeadingOf {
  readonly channel: ChannelName;
  readonly state: ThreadMessagesState;
}

function threadHeading({ channel, state }: HeadingOf): ThreadHeading {
  const untitled = { detail: `#${channel}`, title: null };
  if (state.status !== "loaded") {
    return untitled;
  }
  const { replyCount, title } = state.parent;
  if (typeof title !== "string") {
    return untitled;
  }
  return { detail: detailOf(channel, replyCount), title };
}

export { threadHeading };
