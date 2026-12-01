import type { LogOutEverywhereCounts, SessionView } from "../../logins/index.ts";
import type { SessionAsk, SessionColumn, SessionListState, SessionSort, SortDirection } from "../../board/index.ts";
import { timeOf } from "../../format/index.ts";

const ONE = 1;
const NONE = 0;

const KINDS = { cli: "Terminal", web: "Browser" } as const;
const KIND_COLUMN = { cli: "CLI", web: "Browser" } as const;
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
    return KINDS[madeBy.kind];
  }
  return where;
}

function kindOf(session: SessionView): string {
  return KIND_COLUMN[session.kind];
}

function sessionLabel(session: SessionView): string {
  const { kind, where } = session;
  if (UNKNOWN.has(where)) {
    return KINDS[kind];
  }
  if (kind === "cli") {
    return `cookout CLI on ${where}`;
  }
  return where;
}

function approvedByOf(session: SessionView): readonly string[] {
  const approver = approverOf(session);
  if (approver === NO_APPROVER) {
    return [];
  }
  return [`approved by ${approver}`];
}

function sessionDetail(session: SessionView): string {
  return [
    sessionLabel(session),
    `made ${timeOf(session.madeAt).full}`,
    `last used ${timeOf(session.lastUsedAt).full}`,
    ...approvedByOf(session),
  ].join(" · ");
}

function countWords(count: number): string {
  if (count === ONE) {
    return "1 session";
  }
  return `${String(count)} sessions`;
}

const ORDERS: Readonly<Record<SessionColumn, Readonly<Record<SortDirection, string>>>> = {
  approvedBy: { ascending: "by approver, A to Z", descending: "by approver, Z to A" },
  kind: { ascending: "by kind, A to Z", descending: "by kind, Z to A" },
  lastUsed: { ascending: "least recently used first", descending: "newest first" },
  made: { ascending: "oldest made first", descending: "newest made first" },
  session: { ascending: "by session, A to Z", descending: "by session, Z to A" },
};

interface Counted {
  readonly count: number;
  readonly sort: SessionSort;
}

function countLine({ count, sort }: Counted): string {
  return `${countWords(count)} · ${ORDERS[sort.column][sort.direction]}`;
}

function counted(count: number, one: string, many: string): readonly string[] {
  if (count === NONE) {
    return [];
  }
  if (count === ONE) {
    return [`1 ${one}`];
  }
  return [`${String(count)} ${many}`];
}

function listed(parts: readonly string[]): string {
  return [parts.slice(NONE, -ONE).join(", "), ...parts.slice(-ONE)].filter((part) => part !== "").join(" and ");
}

function willEndWords(willEnd: LogOutEverywhereCounts): string {
  const parts = [
    ...counted(willEnd.sessions, "session", "sessions"),
    ...counted(willEnd.agentSessions, "agent session", "agent sessions"),
    ...counted(willEnd.joinCodes, "join code", "join codes"),
  ];
  if (parts.length === NONE) {
    return "Nothing else is logged in. This browser stays logged in.";
  }
  return `${listed(parts)} will end. This browser stays logged in.`;
}

interface Question {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
}

function questionOf(asked: SessionAsk): Question {
  if (asked.kind === "revoke") {
    return {
      body: "It is logged out at once, with every device and agent session it approved.",
      confirm: "Revoke",
      title: `Revoke ${asked.session.where}?`,
    };
  }
  return { body: willEndWords(asked.willEnd), confirm: "Revoke all others", title: "Revoke all others?" };
}

function refusalWords(state: SessionListState): string | null {
  if (state.action.status !== "failed") {
    return null;
  }
  return `Couldn't do that. ${state.action.message}`;
}

function alertOf(state: SessionListState): string | null {
  if (state.asked !== null) {
    return null;
  }
  return refusalWords(state);
}

export { alertOf, approverOf, countLine, kindOf, sessionLabel, questionOf, refusalWords, sessionDetail };
