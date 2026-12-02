import { Array as Arr, pipe } from "effect";
import { QuietLink, Tag } from "../../../app/modules/design-system/content.tsx";
import type { IssueFacts } from "../cards.ts";
import { PullList } from "./pull-list.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

interface IssueFactsListProps {
  readonly facts: IssueFacts;
}

function assigned(assignees: readonly string[]): string {
  return pipe(
    assignees,
    Arr.map((login) => `@${login}`),
    Arr.join(", "),
  );
}

export function IssueFactsList(props: IssueFactsListProps): ReactNode {
  const { facts } = props;
  return (
    <section className="flex flex-col gap-2 text-xs text-muted-foreground">
      <p className="flex flex-wrap items-center gap-2">
        <Tag label={facts.state} />
        <span>{assigned(facts.assignees)}</span>
        <QuietLink href={facts.url}>{TEXT.onGithub}</QuietLink>
      </p>
      <PullList pulls={facts.pulls} />
    </section>
  );
}
