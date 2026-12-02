import { DetailScroll } from "./detail-scroll.tsx";
import { PostList } from "./post-list.tsx";
import { QuietLink } from "../../../app/modules/design-system/content.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";
import type { ThreadShown } from "./detail-kinds.ts";
import { boardThreadHref } from "./board-href.ts";

interface ThreadDetailProps {
  readonly detail: ThreadShown;
}

const NO_POSTS = [] as const;

export function ThreadDetail(props: ThreadDetailProps): ReactNode {
  const { thread } = props.detail;
  if (thread === null) {
    return (
      <DetailScroll>
        <PostList posts={NO_POSTS} source={props.detail.source} />
      </DetailScroll>
    );
  }
  return (
    <DetailScroll>
      <QuietLink href={boardThreadHref({ channel: thread.channel, id: props.detail.id })}>{TEXT.onBoard}</QuietLink>
      <PostList posts={thread.posts} source={props.detail.source} />
    </DetailScroll>
  );
}
