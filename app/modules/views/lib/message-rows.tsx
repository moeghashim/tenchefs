import { Alert, Skeleton } from "../../design-system/content.tsx";
import type { ChannelMessagesState, ThreadClosing } from "../../board/index.ts";
import { CardBody } from "../../design-system/layout.tsx";
import { ChannelTop } from "./channel-top.tsx";
import { FeedStream } from "./feed-stream.tsx";
import type { FeedStreamProps } from "./feed-stream.tsx";
import type { ReactNode } from "react";
import { ReadRefusal } from "./read-refusal.tsx";
import type { Unread } from "../../unread/index.ts";
import { textOf } from "../../text/index.ts";
import { useId } from "react";
import { useThreadNews } from "./use-unread-levels.ts";

interface MessageRowsProps {
  readonly channel: FeedStreamProps["channel"];
  readonly state: ChannelMessagesState;
  readonly me: string;
  readonly held: FeedStreamProps["held"];
  readonly open: FeedStreamProps["open"];
  readonly readPosition: number | null;
  readonly unread: Unread;
  readonly closing: ThreadClosing;
  readonly reply: FeedStreamProps["reply"];
}

export type { MessageRowsProps };

export function MessageRows(props: MessageRowsProps): ReactNode {
  const { channel, state } = props;
  const threads = useThreadNews({ me: props.me, unread: props.unread });
  const feed = useId();
  if (state.status === "loading") {
    return (
      <CardBody>
        <Skeleton width="short" />
        <Skeleton width="long" />
      </CardBody>
    );
  }
  if (state.status === "failed") {
    return <Alert>{textOf("messageRows.couldntLoadTheMessages", { code: state.code, message: state.message })}</Alert>;
  }
  return (
    <>
      <ChannelTop channel={channel} feed={feed} state={state} />
      <FeedStream
        closing={props.closing}
        channel={channel}
        held={props.held}
        feed={feed}
        label={textOf("messageRows.messages")}
        me={props.me}
        menu={props.unread.menu}
        open={props.open}
        readPosition={props.readPosition}
        reply={props.reply}
        state={state}
        threads={threads}
      />
      <ReadRefusal read={state.read} />
    </>
  );
}
