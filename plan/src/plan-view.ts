import type { Card } from "./cards.ts";
import type { CookoutClient } from "../../app/modules/sdk/index.ts";
import { Effect } from "effect";
import { readIssues } from "./github.ts";
import { readWaiting } from "./board.ts";

type Source = "failed" | "loading" | "ready";

interface Read {
  readonly cards: readonly Card[];
  readonly source: Source;
}

interface PlanView {
  readonly issues: readonly Card[];
  readonly waiting: readonly Card[];
  readonly github: Source;
  readonly board: Source;
}

const firstView: PlanView = { board: "loading", github: "loading", issues: [], waiting: [] };

const together = { concurrency: "unbounded" } as const;

const failed: Read = { cards: [], source: "failed" };

function settled<Failed>(reading: Effect.Effect<readonly Card[], Failed>): Effect.Effect<Read> {
  return Effect.match(reading, {
    onFailure: (): Read => failed,
    onSuccess: (cards): Read => ({ cards, source: "ready" }),
  });
}

function viewOf([issues, waiting]: readonly [Read, Read]): PlanView {
  return { board: waiting.source, github: issues.source, issues: issues.cards, waiting: waiting.cards };
}

function readPlan(client: CookoutClient): Effect.Effect<PlanView> {
  const issues = settled(readIssues());
  const waiting = settled(readWaiting(client));
  return Effect.map(Effect.all([issues, waiting], together), viewOf);
}

export type { PlanView, Source };
export { firstView, readPlan };
