import type { MessageId } from "../../app/modules/sdk/index.ts";
import { String as Str } from "effect";
import { isMessageId } from "../../app/modules/messages/index.ts";

type Selection =
  | { readonly kind: "issue"; readonly number: number }
  | { readonly kind: "thread"; readonly id: MessageId }
  | { readonly kind: "none" };

type Tab = "kanban" | "progress" | "services";

interface PlanRoute {
  readonly name: "plan";
  readonly tab: Tab;
  readonly selected: Selection;
}

const NONE: Selection = { kind: "none" };

const PLAN = /^#\/plan(?:\/(?<rest>.*))?$/u;

const ISSUE = /^issue\/(?<number>\d+)$/u;

const THREAD = /^thread\/(?<id>\d+)$/u;

const CLOSED = "#/plan";

const SERVICES = "#/plan/services";

const PROGRESS = "#/plan/progress";

const TABS: Readonly<Record<string, Tab | undefined>> = { progress: "progress", services: "services" };

function selectionOf(rest: string): Selection {
  if (ISSUE.test(rest)) {
    return { kind: "issue", number: Number(Str.replace(ISSUE, "$<number>")(rest)) };
  }
  const id = Number(Str.replace(THREAD, "$<id>")(rest));
  if (THREAD.test(rest) && isMessageId(id)) {
    return { id, kind: "thread" };
  }
  return NONE;
}

function issueHref(number: number): string {
  return `${CLOSED}/issue/${String(number)}`;
}

function threadHref(id: MessageId): string {
  return `${CLOSED}/thread/${String(id)}`;
}

function openHref(selection: Selection): string {
  if (selection.kind === "issue") {
    return issueHref(selection.number);
  }
  if (selection.kind === "thread") {
    return threadHref(selection.id);
  }
  return CLOSED;
}

function planMatch(hash: string): PlanRoute | false {
  if (!PLAN.test(hash)) {
    return false;
  }
  const rest = Str.replace(PLAN, "$<rest>")(hash);
  const tab = TABS[rest] ?? "kanban";
  return { name: "plan", selected: selectionOf(rest), tab };
}

export type { PlanRoute, Selection, Tab };
export { CLOSED, PROGRESS, SERVICES, issueHref, openHref, planMatch, threadHref };
