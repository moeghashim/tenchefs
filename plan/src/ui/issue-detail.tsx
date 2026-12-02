import { DetailScroll } from "./detail-scroll.tsx";
import type { IssueFacts } from "../cards.ts";
import { IssueFactsList } from "./issue-facts-list.tsx";
import type { IssueShown } from "./detail-kinds.ts";
import { PostList } from "./post-list.tsx";
import type { ReactNode } from "react";
import { useMemo } from "react";

interface IssueDetailProps {
  readonly detail: IssueShown;
  readonly facts: IssueFacts;
}

export function IssueDetail(props: IssueDetailProps): ReactNode {
  const { detail, facts } = props;
  const posts = useMemo(() => [facts.opened, ...detail.comments], [detail.comments, facts.opened]);
  return (
    <DetailScroll>
      <IssueFactsList facts={facts} />
      <PostList posts={posts} source={detail.source} />
    </DetailScroll>
  );
}
