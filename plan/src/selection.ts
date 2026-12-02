import type { MessageId } from "../../app/modules/sdk/index.ts";
import { String as Str } from "effect";
import { isMessageId } from "../../app/modules/messages/index.ts";
import { useSyncExternalStore } from "react";

type Selection =
  | { readonly kind: "issue"; readonly number: number }
  | { readonly kind: "thread"; readonly id: MessageId }
  | { readonly kind: "none" };

const NONE: Selection = { kind: "none" };

const ISSUE = /^#\/issue\/(?<number>\d+)$/u;

const THREAD = /^#\/thread\/(?<id>\d+)$/u;

const CLOSED = "#/plan";

type Tab = "kanban" | "progress" | "services";

const SERVICES = "#/services";

const PROGRESS = "#/progress";

function tabOf(hash: string): Tab {
  if (hash === SERVICES) {
    return "services";
  }
  if (hash === PROGRESS) {
    return "progress";
  }
  return "kanban";
}

function selectionOf(hash: string): Selection {
  if (ISSUE.test(hash)) {
    return { kind: "issue", number: Number(Str.replace(ISSUE, "$<number>")(hash)) };
  }
  const id = Number(Str.replace(THREAD, "$<id>")(hash));
  if (THREAD.test(hash) && isMessageId(id)) {
    return { id, kind: "thread" };
  }
  return NONE;
}

function issueHref(number: number): string {
  return `#/issue/${String(number)}`;
}

function threadHref(id: MessageId): string {
  return `#/thread/${String(id)}`;
}

function subscribe(listener: () => void): () => void {
  globalThis.addEventListener("hashchange", listener);
  return () => {
    globalThis.removeEventListener("hashchange", listener);
  };
}

function currentHash(): string {
  return globalThis.location.hash;
}

function useHash(): string {
  return useSyncExternalStore(subscribe, currentHash);
}

export type { Selection, Tab };
export { CLOSED, PROGRESS, SERVICES, issueHref, selectionOf, tabOf, threadHref, useHash };
