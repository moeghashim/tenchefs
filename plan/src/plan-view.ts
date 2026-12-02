import type { Card, IssueFacts, Post } from "./cards.ts";
import type { CookoutClient, MessageId } from "../../app/modules/sdk/index.ts";
import { readChannels, readWaiting } from "./board.ts";
import { Effect } from "effect";
import type { Issues } from "./github.ts";
import type { LayerProgress } from "./prd.ts";
import type { Thread } from "./board.ts";
import { readIssues } from "./github.ts";
import { readProgress } from "./prd.ts";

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
  readonly progress: readonly LayerProgress[];
  readonly prd: Source;
}

interface Settled<Value> {
  readonly value: Value;
  readonly source: Source;
}

type Reads = readonly [
  Settled<Issues>,
  Settled<readonly Card[]>,
  Settled<readonly string[]>,
  Settled<readonly LayerProgress[]>,
];

const NO_DETAIL: Detail = { kind: "none" };

const firstView: PlanView = {
  board: "loading",
  channels: [],
  detail: NO_DETAIL,
  facts: {},
  github: "loading",
  issues: [],
  prd: "loading",
  progress: [],
  waiting: [],
};

const together = { concurrency: "unbounded" } as const;

const NO_ISSUES: Issues = { cards: [], facts: {} };

const NO_CARDS: readonly Card[] = [];

const NO_NAMES: readonly string[] = [];

const NO_LAYERS: readonly LayerProgress[] = [];

function settled<Value, Failed>(reading: Effect.Effect<Value, Failed>, fallback: Value): Effect.Effect<Settled<Value>> {
  return Effect.match(reading, {
    onFailure: (): Settled<Value> => ({ source: "failed", value: fallback }),
    onSuccess: (value): Settled<Value> => ({ source: "ready", value }),
  });
}

function viewOf([issues, waiting, channels, progress]: Reads): Partial<PlanView> {
  return {
    board: waiting.source,
    channels: channels.value,
    facts: issues.value.facts,
    github: issues.source,
    issues: issues.value.cards,
    prd: progress.source,
    progress: progress.value,
    waiting: waiting.value,
  };
}

function readPlan(client: CookoutClient): Effect.Effect<Partial<PlanView>> {
  const issues = settled(readIssues(), NO_ISSUES);
  const waiting = settled(readWaiting(client), NO_CARDS);
  const channels = settled(readChannels(client), NO_NAMES);
  const progress = settled(readProgress(), NO_LAYERS);
  return Effect.map(Effect.all([issues, waiting, channels, progress], together), viewOf);
}

export type { Detail, PlanView, Source };
export { NO_DETAIL, firstView, readPlan };
