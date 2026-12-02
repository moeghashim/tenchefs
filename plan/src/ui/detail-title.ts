import { Array as Arr, Option, Record, pipe } from "effect";
import type { Card, IssueFacts } from "../cards.ts";
import type { IssueShown, ThreadShown } from "./detail-kinds.ts";
import type { Detail } from "../plan-view.ts";
import { TEXT } from "./text.ts";
import { threadHref } from "../selection.ts";

interface Titling {
  readonly label: string;
  readonly title: string;
  readonly detail: string;
}

interface TitleSource {
  readonly detail: Detail;
  readonly facts: Readonly<Record<string, IssueFacts>>;
  readonly waiting: readonly Card[];
}

const NO_TITLING: Titling = { detail: "", label: TEXT.thread, title: TEXT.thread };

function issueTitling(detail: IssueShown, facts: Readonly<Record<string, IssueFacts>>): Titling {
  const label = TEXT.issue(detail.number);
  return Option.match(Record.get(facts, String(detail.number)), {
    onNone: (): Titling => ({ detail: "", label, title: label }),
    onSome: (found): Titling => ({ detail: label, label, title: found.title }),
  });
}

function threadTitling(detail: ThreadShown, waiting: readonly Card[]): Titling {
  if (detail.thread !== null) {
    return { detail: `#${detail.thread.channel}`, label: TEXT.thread, title: detail.thread.title };
  }
  const href = threadHref(detail.id);
  return pipe(
    waiting,
    Arr.findFirst((card) => card.href === href),
    Option.match({
      onNone: (): Titling => NO_TITLING,
      onSome: (card): Titling => ({ detail: card.meta, label: TEXT.thread, title: card.title }),
    }),
  );
}

function titleOf(source: TitleSource): Titling {
  const { detail } = source;
  if (detail.kind === "issue") {
    return issueTitling(detail, source.facts);
  }
  if (detail.kind === "thread") {
    return threadTitling(detail, source.waiting);
  }
  return NO_TITLING;
}

export type { Titling };
export { titleOf };
