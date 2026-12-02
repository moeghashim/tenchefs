import type { Post } from "../cards.ts";
import { PostText } from "./post-text.tsx";
import type { ReactNode } from "react";
import { dateTimeOf } from "../../../app/modules/format/index.ts";

interface PostItemProps {
  readonly post: Post;
}

export function PostItem(props: PostItemProps): ReactNode {
  const { post } = props;
  return (
    <li className="flex flex-col gap-1">
      <p className="flex items-baseline gap-2 text-[13px]">
        <span className="font-semibold">{post.author}</span>
        <time className="text-xs text-muted-foreground" dateTime={post.at}>
          {dateTimeOf(post.at)}
        </time>
      </p>
      <PostText text={post.text} />
    </li>
  );
}
