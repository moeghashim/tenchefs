import type { SessionColumn, SessionSort } from "../../board/index.ts";
import { approverOf, kindOf, sessionLabel } from "./sessions-words.ts";
import type { SessionView } from "../../logins/index.ts";
import { millisOf } from "../../format/index.ts";

type Compare = (first: SessionView, second: SessionView) => number;

function byText(textOf: (session: SessionView) => string): Compare {
  return (first, second) => textOf(first).localeCompare(textOf(second));
}

function byTime(timeOf: (session: SessionView) => string): Compare {
  return (first, second) => millisOf(timeOf(first)) - millisOf(timeOf(second));
}

const COMPARES: Readonly<Record<SessionColumn, Compare>> = {
  approvedBy: byText(approverOf),
  kind: byText(kindOf),
  lastUsed: byTime((session) => session.lastUsedAt),
  made: byTime((session) => session.madeAt),
  session: byText(sessionLabel),
};

interface Listed {
  readonly sessions: readonly SessionView[];
  readonly sort: SessionSort;
}

function sortedSessions({ sessions, sort }: Listed): readonly SessionView[] {
  const ascending = sessions.toSorted(COMPARES[sort.column]);
  if (sort.direction === "ascending") {
    return ascending;
  }
  return ascending.toReversed();
}

export { sortedSessions };
