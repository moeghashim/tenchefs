import type { CountedKey, PlainTextKey } from "../../text/index.ts";
import type { LogOutEverywhereCounts, SessionView } from "../../logins/index.ts";
import type { SessionAsk, SessionColumn, SessionListState, SessionSort, SortDirection } from "../../board/index.ts";
import { countedText, listText, textOf } from "../../text/index.ts";
import { timeOf } from "../../format/index.ts";

const NONE = 0;

const KINDS = { cli: "sessionsWords.terminal", web: "sessionsWords.browser" } as const;
const KIND_COLUMN = { cli: "sessionsWords.cliColumn", web: "sessionsWords.webColumn" } as const;
const NO_APPROVER = "—";
const UNNAMED_BROWSER = "web browser";
const UNKNOWN: ReadonlySet<string> = new Set(["", UNNAMED_BROWSER]);

function approverOf(session: SessionView): string {
  const madeBy = session.madeBy ?? null;
  if (madeBy === null) {
    return NO_APPROVER;
  }
  const where = madeBy.where ?? "";
  if (UNKNOWN.has(where)) {
    return textOf(KINDS[madeBy.kind]);
  }
  return where;
}

function kindOf(session: SessionView): string {
  return textOf(KIND_COLUMN[session.kind]);
}

function sessionLabel(session: SessionView): string {
  const { kind, where } = session;
  if (UNKNOWN.has(where)) {
    return textOf(KINDS[kind]);
  }
  if (kind === "cli") {
    return textOf("sessionsWords.cliOn", { where });
  }
  return where;
}

function approvedByOf(session: SessionView): readonly string[] {
  const approver = approverOf(session);
  if (approver === NO_APPROVER) {
    return [];
  }
  return [textOf("sessionsWords.approvedBy", { approver })];
}

function sessionDetail(session: SessionView): string {
  return [
    sessionLabel(session),
    textOf("sessionsWords.made", { time: timeOf(session.madeAt).full }),
    textOf("sessionsWords.lastUsed", { time: timeOf(session.lastUsedAt).full }),
    ...approvedByOf(session),
  ].join(" · ");
}

const ORDERS: Readonly<Record<SessionColumn, Readonly<Record<SortDirection, PlainTextKey>>>> = {
  approvedBy: { ascending: "sessionsWords.byApproverAscending", descending: "sessionsWords.byApproverDescending" },
  kind: { ascending: "sessionsWords.byKindAscending", descending: "sessionsWords.byKindDescending" },
  lastUsed: { ascending: "sessionsWords.byLastUsedAscending", descending: "sessionsWords.byLastUsedDescending" },
  made: { ascending: "sessionsWords.byMadeAscending", descending: "sessionsWords.byMadeDescending" },
  session: { ascending: "sessionsWords.bySessionAscending", descending: "sessionsWords.bySessionDescending" },
};

interface Counted {
  readonly count: number;
  readonly sort: SessionSort;
}

function countLine({ count, sort }: Counted): string {
  const order = textOf(ORDERS[sort.column][sort.direction]);
  return `${countedText({ count, key: "sessionsWords.sessions" })} · ${order}`;
}

function counted(key: CountedKey, count: number): readonly string[] {
  if (count === NONE) {
    return [];
  }
  return [countedText({ count, key })];
}

function willEndWords(willEnd: LogOutEverywhereCounts): string {
  const parts = [
    ...counted("sessionsWords.sessions", willEnd.sessions),
    ...counted("sessionsWords.agentSessions", willEnd.agentSessions),
    ...counted("sessionsWords.joinCodes", willEnd.joinCodes),
  ];
  if (parts.length === NONE) {
    return textOf("sessionsWords.nothingElse");
  }
  return textOf("sessionsWords.willEnd", { ending: listText(parts) });
}

interface Question {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
}

function questionOf(asked: SessionAsk): Question {
  if (asked.kind === "revoke") {
    return {
      body: textOf("sessionsWords.revokeBody"),
      confirm: textOf("sessionsWords.revoke"),
      title: textOf("sessionsWords.revokeTitle", { where: asked.session.where }),
    };
  }
  return {
    body: willEndWords(asked.willEnd),
    confirm: textOf("sessionsWords.revokeOthers"),
    title: textOf("sessionsWords.revokeOthersTitle"),
  };
}

function refusalWords(state: SessionListState): string | null {
  if (state.action.status !== "failed") {
    return null;
  }
  return textOf("sessionsWords.failed", { message: state.action.message });
}

function alertOf(state: SessionListState): string | null {
  if (state.asked !== null) {
    return null;
  }
  return refusalWords(state);
}

export { alertOf, approverOf, countLine, kindOf, sessionLabel, questionOf, refusalWords, sessionDetail };
