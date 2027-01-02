import type { Message, ReadReceipt, Reply, TopLevelMessage } from "../../sdk/index.ts";
import type { MessageMenu } from "../../unread/index.ts";
import { PostReplies } from "./post-replies.tsx";
import { PostStream } from "./post-stream.tsx";
import type { ReactNode } from "react";
import type { Reply as ReplyAction } from "./use-message-menu.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";

const NONE = 0;
const NO_RECEIPTS: readonly ReadReceipt[] = [];

interface ChannelPostStreamsProps {
  readonly posts: readonly TopLevelMessage[];
  readonly post: Message;
  readonly replies: readonly Reply[];
  readonly replyReceipts: readonly ReadReceipt[];
  readonly me: string;
  readonly menu: MessageMenu;
  readonly reply: ReplyAction;
}

export function ChannelPostStreams(props: ChannelPostStreamsProps): ReactNode {
  const { me, menu, post, posts } = props;
  const upTo = useMemo(() => posts.filter((message) => message.id <= post.id), [posts, post]);
  const later = useMemo(() => posts.filter((message) => message.id > post.id), [posts, post]);
  return (
    <>
      <PostStream
        after={null}
        label={textOf("channelPostStreams.posts")}
        me={me}
        menu={menu}
        messages={upTo}
        readPosition={null}
        receipts={NO_RECEIPTS}
        reply={props.reply}
      />
      {props.replies.length > NONE && (
        <PostReplies me={me} menu={menu} post={post} receipts={props.replyReceipts} replies={props.replies} />
      )}
      {later.length > NONE && (
        <PostStream
          after={post}
          label={textOf("channelPostStreams.later")}
          me={me}
          menu={menu}
          messages={later}
          readPosition={null}
          receipts={NO_RECEIPTS}
          reply={props.reply}
        />
      )}
    </>
  );
}
