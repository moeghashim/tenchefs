import type { Card, IssueFacts, Post } from "./cards.ts";
import type { CookoutClient, MessageId } from "../../app/modules/sdk/index.ts";
import { readChannels, readWaiting } from "./board.ts";
import { Effect } from "effect";
import type { Issues } from "./github.ts";
import type { Thread } from "./board.ts";
import { readIssues } from "./github.ts";

type Source = "failed" | "loading" | "ready";

type Detail =
  | { readonly kind: "none" }
  | { readonly kind: "issue"; readonly number: number; readonly comments: readonly Post[]; readonly source: Source }
  | { readonly kind: "thread"; readonly id: MessageId; readonly thread: Thread | null; readonly source: Source };

interface PlanView {
  readonly issues: readonly Card[];
  readonly facts: Readonly<Record<string, IssueFacts>>;
  readonly waiting: readonly Card[];
  readonly channels: readonly string[];
  readonly github: Source;
  readonly board: Source;
  readonly detail: Detail;
}

interface Settled<Value> {
  readonly value: Value;
  readonly source: Source;
}

type Reads = readonly [Settled<Issues>, Settled<readonly Card[]>, Settled<readonly string[]>];

const NO_DETAIL: Detail = { kind: "none" };

const firstView: PlanView = {
  board: "loading",
  channels: [],
  detail: NO_DETAIL,
  facts: {},
  github: "loading",
  issues: [],
  waiting: [],
};

const together = { concurrency: "unbounded" } as const;

const NO_ISSUES: Issues = { cards: [], facts: {} };

const NO_CARDS: readonly Card[] = [];

const NO_NAMES: readonly string[] = [];

function settled<Value, Failed>(reading: Effect.Effect<Value, Failed>, fallback: Value): Effect.Effect<Settled<Value>> {
  return Effect.match(reading, {
    onFailure: (): Settled<Value> => ({ source: "failed", value: fallback }),
    onSuccess: (value): Settled<Value> => ({ source: "ready", value }),
  });
}

function viewOf([issues, waiting, channels]: Reads): Partial<PlanView> {
  return {
    board: waiting.source,
    channels: channels.value,
    facts: issues.value.facts,
    github: issues.source,
    issues: issues.value.cards,
    waiting: waiting.value,
  };
}

function readPlan(client: CookoutClient): Effect.Effect<Partial<PlanView>> {
  const issues = settled(readIssues(), NO_ISSUES);
  const waiting = settled(readWaiting(client), NO_CARDS);
  const channels = settled(readChannels(client), NO_NAMES);
  return Effect.map(Effect.all([issues, waiting, channels], together), viewOf);
}

export type { Detail, PlanView, Source };
export { NO_DETAIL, firstView, readPlan };
