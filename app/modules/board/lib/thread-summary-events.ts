import type { CookoutEvent, MessageId, ThreadSummary, TopLevelMessage } from "../../sdk/index.ts";

type Summaries = ReadonlyMap<MessageId, ThreadSummary>;

interface SummariesHeld {
  readonly summaries: Summaries;
}

interface Hearing<Held extends SummariesHeld> {
  readonly held: Held;
  readonly event: CookoutEvent;
}

function titleIn({ title }: TopLevelMessage): Pick<ThreadSummary, "title"> {
  if (typeof title === "string") {
    return { title };
  }
  return {};
}

function closedIn({ closedAt }: TopLevelMessage): Pick<ThreadSummary, "closedAt"> {
  if (typeof closedAt === "string") {
    return { closedAt };
  }
  return {};
}

interface SummaryAt<Held extends SummariesHeld> {
  readonly held: Held;
  readonly id: MessageId;
}

function summaryIn({ held, id }: SummaryAt<SummariesHeld>): ThreadSummary | null {
  return held.summaries.get(id) ?? null;
}

function withoutSummary<Held extends SummariesHeld>({ held, id }: SummaryAt<Held>): Held {
  if (!held.summaries.has(id)) {
    return held;
  }
  const summaries = new Map(held.summaries);
  summaries.delete(id);
  return { ...held, summaries };
}

function withChanged<Held extends SummariesHeld>(held: Held, parent: TopLevelMessage): Held {
  const known = summaryIn({ held, id: parent.id });
  if (known === null || (known.title === parent.title && known.closedAt === parent.closedAt)) {
    return held;
  }
  const { channel, id, text } = known;
  const changed = { channel, id, text, ...titleIn(parent), ...closedIn(parent) };
  return { ...held, summaries: new Map(held.summaries).set(id, changed) };
}

function appliedToSummaries<Held extends SummariesHeld>({ event, held }: Hearing<Held>): Held {
  if (event.type === "thread") {
    return withChanged(held, event.parent);
  }
  if (event.type === "message-deleted") {
    return withoutSummary({ held, id: event.message.id });
  }
  return held;
}

export { type Summaries, appliedToSummaries, summaryIn, withoutSummary };
