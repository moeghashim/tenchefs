import type { ChannelName, Message, TopLevelMessage } from "../../sdk/index.ts";
import { threadRead, useBoardStore, useShownThread } from "./use-board.ts";
import { useCallback, useSyncExternalStore } from "react";
import type { Composer } from "./thread-draft.ts";
import type { Draft } from "../../composer/index.ts";
import type { Selection } from "../../unread/index.ts";
import type { ThreadMessagesState } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";
import { threadDraft } from "./thread-draft.ts";

interface ChannelReplyOf {
  readonly composer: Composer;
  readonly channel: ChannelName;
  readonly selection: Selection;
  readonly newest: TopLevelMessage;
  readonly me: string;
  readonly replied: () => void;
}

interface ChannelReply {
  readonly post: Message;
  readonly state: ThreadMessagesState;
  readonly draft: Draft;
  readonly field: string;
  readonly onReply: (names: readonly string[], message: Message) => void;
  readonly replied: () => void;
}

export function useChannelReply({ channel, composer, me, newest, replied, selection }: ChannelReplyOf): ChannelReply {
  const { replyPost } = useSyncExternalStore(selection.subscribe, selection.snapshot);
  const post = replyPost ?? newest;
  const store = useBoardStore();
  const { read: messages, state } = useShownThread({ place: { channel, id: post.id } });
  const draft = threadDraft({ channel, composer, me, messages, thread: post.id });
  const onReply = useCallback(
    (_names: readonly string[], message: Message) => {
      selection.chooseReplyPost(message);
      const chosen = threadRead({ place: { channel, id: message.id }, store });
      threadDraft({ channel, composer, me, messages: chosen, thread: message.id }).replyTo([]);
    },
    [channel, composer, me, selection, store],
  );
  return {
    draft,
    field: textOf("channelReply.replyTo", { name: post.author.name }),
    onReply,
    post,
    replied,
    state,
  };
}

export type { Composer } from "./thread-draft.ts";
