import { Array as Arr, pipe } from "effect";
import { Muted } from "../../../app/modules/design-system/content.tsx";
import type { Post } from "../cards.ts";
import { PostItem } from "./post-item.tsx";
import type { ReactNode } from "react";
import type { Source } from "../plan-view.ts";
import { TEXT } from "./text.ts";

interface PostListProps {
  readonly posts: readonly Post[];
  readonly source: Source;
}

export function PostList(props: PostListProps): ReactNode {
  return (
    <>
      <ol className="flex flex-col gap-4">
        {pipe(
          props.posts,
          Arr.map((post) => <PostItem key={post.key} post={post} />),
        )}
      </ol>
      {props.source === "loading" && <Muted>{TEXT.loading}</Muted>}
      {props.source === "failed" && <Muted>{TEXT.readFailed}</Muted>}
    </>
  );
}
