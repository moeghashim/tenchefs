import { Option, Record } from "effect";
import type { Detail } from "../plan-view.ts";
import { IssueDetail } from "./issue-detail.tsx";
import type { IssueFacts } from "../cards.ts";
import { MissingDetail } from "./missing-detail.tsx";
import type { ReactNode } from "react";
import { ThreadDetail } from "./thread-detail.tsx";

interface DetailBodyProps {
  readonly detail: Detail;
  readonly facts: Readonly<Record<string, IssueFacts>>;
}

export function DetailBody(props: DetailBodyProps): ReactNode {
  const { detail } = props;
  if (detail.kind === "issue") {
    const facts = Option.getOrNull(Record.get(props.facts, String(detail.number)));
    if (facts === null) {
      return <MissingDetail />;
    }
    return <IssueDetail detail={detail} facts={facts} />;
  }
  if (detail.kind === "thread") {
    return <ThreadDetail detail={detail} />;
  }
  return null;
}
