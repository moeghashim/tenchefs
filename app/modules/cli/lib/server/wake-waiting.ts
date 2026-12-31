import { Array as Arr, Order } from "effect";
import type { InboxItem, MessageId } from "../../../sdk/index.ts";
import type { ChildProcessSpawner } from "effect/process";
import type { Effect } from "effect";
import type { LiveDeliveryNeeds } from "./live-delivery-seam.ts";
import type { RecoveryStep } from "../../../presence/index.ts";
import type { RunFailure } from "./wake-run-failure.ts";

const RUNS_PER_MENTION = 2;
const NONE = 0;
const ONE = 1;

type Spawner = ChildProcessSpawner.ChildProcessSpawner | LiveDeliveryNeeds;

interface During {
  readonly recovery: (step: RecoveryStep) => Effect.Effect<void>;
  readonly started: Effect.Effect<void>;
  readonly ended: Effect.Effect<void>;
  readonly failed: (
    failure: RunFailure,
    given: readonly InboxItem[],
    undelivered: ReadonlySet<MessageId>,
  ) => Effect.Effect<void>;
}

interface Waiting {
  readonly delivering: ReadonlySet<MessageId>;
  readonly held: boolean;
  readonly inRun: readonly MessageId[];
  readonly queued: readonly InboxItem[];
  readonly runs: ReadonlyMap<MessageId, number>;
  readonly running: boolean;
}

interface Heard {
  readonly fresh: readonly InboxItem[];
  readonly running: boolean;
}

const nothingWaiting: Waiting = {
  delivering: new Set(),
  held: false,
  inRun: [],
  queued: [],
  running: false,
  runs: new Map(),
};

const byMessage = Order.mapInput(Order.Number, (item: InboxItem): number => item.message.id);

function sameMessage(one: InboxItem, other: InboxItem): boolean {
  return one.message.id === other.message.id;
}

function idsOf(items: readonly InboxItem[]): readonly MessageId[] {
  return Arr.map(items, ({ message }) => message.id);
}

function isMention(item: InboxItem): boolean {
  return Arr.contains(item.reasons, "mention");
}

function runsOf(waiting: Waiting, id: MessageId): number {
  return waiting.runs.get(id) ?? NONE;
}

function withHeard(items: readonly InboxItem[]) {
  return (waiting: Waiting): readonly [Heard, Waiting] => {
    const known = new Set([...waiting.runs.keys(), ...idsOf(waiting.queued), ...waiting.delivering]);
    const unknown = Arr.filter(items, ({ message }) => !known.has(message.id));
    const fresh = Arr.dedupeWith(unknown, sameMessage);
    const heard = { fresh, running: waiting.running };
    if (waiting.running) {
      return [heard, { ...waiting, delivering: new Set([...waiting.delivering, ...idsOf(fresh)]) }];
    }
    return [heard, { ...waiting, queued: [...waiting.queued, ...fresh] }];
  };
}

interface Left {
  readonly delivered: readonly InboxItem[];
  readonly left: readonly InboxItem[];
}

function withLeft({ delivered, left }: Left) {
  const ids = new Set(idsOf(delivered));
  return (waiting: Waiting): Waiting => ({
    ...waiting,
    delivering: new Set(Arr.filter([...waiting.delivering], (id) => !ids.has(id))),
    queued: [...waiting.queued, ...left],
  });
}

function withRun(given: readonly InboxItem[]) {
  return (waiting: Waiting): Waiting => {
    const counted = Arr.map(idsOf(given), (id) => [id, runsOf(waiting, id) + ONE] as const);
    return { ...waiting, runs: new Map([...waiting.runs, ...counted]) };
  };
}

function forgetting(waiting: Waiting, items: readonly InboxItem[]): ReadonlyMap<MessageId, number> {
  const ids = new Set(idsOf(items));
  return new Map(Arr.filter([...waiting.runs], ([id]: readonly [MessageId, number]) => !ids.has(id)));
}

function withSpent(given: readonly InboxItem[]) {
  return (waiting: Waiting): Waiting => {
    const spent = Arr.map(idsOf(given), (id) => [id, RUNS_PER_MENTION] as const);
    return { ...waiting, runs: new Map([...waiting.runs, ...spent]) };
  };
}

function withRetried(unread: readonly InboxItem[]) {
  return (waiting: Waiting): Waiting => {
    const again = Arr.filter(unread, ({ message }) => runsOf(waiting, message.id) < RUNS_PER_MENTION);
    if (waiting.held) {
      return { ...waiting, runs: forgetting(waiting, again) };
    }
    return { ...waiting, queued: [...again, ...waiting.queued] };
  };
}

function withHeld(waiting: Waiting): Waiting {
  return { ...waiting, held: true, queued: [], runs: forgetting(waiting, waiting.queued) };
}

function withReleased(waiting: Waiting): Waiting {
  return { ...waiting, held: false };
}

function takeQueued(waiting: Waiting): readonly [readonly InboxItem[], Waiting] {
  return [waiting.queued, { ...waiting, queued: [], running: true }];
}

function doneRunning(waiting: Waiting): Waiting {
  return { ...waiting, inRun: [], running: false };
}

function withInRun(given: readonly InboxItem[]) {
  return (waiting: Waiting): Waiting => ({ ...waiting, inRun: idsOf(given) });
}

function unreadAmong(items: readonly InboxItem[]) {
  const ids = new Set(idsOf(items));
  return (inbox: readonly InboxItem[]): readonly InboxItem[] => {
    const unread = Arr.filter(inbox, ({ message }) => ids.has(message.id));
    return Arr.sort(Arr.dedupeWith(unread, sameMessage), byMessage);
  };
}

function waitsToo(waiting: Waiting, given: ReadonlySet<MessageId>) {
  return ({ message, reasons }: InboxItem): boolean =>
    !waiting.held &&
    Arr.contains(reasons, "mention") &&
    !given.has(message.id) &&
    !waiting.delivering.has(message.id) &&
    runsOf(waiting, message.id) < RUNS_PER_MENTION;
}

function isUndelivered(waiting: Waiting) {
  return ({ message }: InboxItem): boolean => runsOf(waiting, message.id) >= RUNS_PER_MENTION;
}

function undeliveredAmong(items: readonly InboxItem[]) {
  return (waiting: Waiting): ReadonlySet<MessageId> => {
    const undelivered = Arr.filter(items, isUndelivered(waiting));
    return new Set(idsOf(undelivered));
  };
}

function withRedelivered(mentions: readonly InboxItem[]) {
  return (waiting: Waiting): readonly [number, Waiting] => {
    const undelivered = Arr.dedupeWith(Arr.filter(mentions, isUndelivered(waiting)), sameMessage);
    const forgotten = { ...waiting, runs: forgetting(waiting, undelivered) };
    return [undelivered.length, withRetried(undelivered)(forgotten)];
  };
}

interface Taken {
  readonly inbox: readonly InboxItem[];
  readonly taken: readonly InboxItem[];
}

function batchOf({ inbox, taken }: Taken) {
  return (waiting: Waiting): readonly [readonly InboxItem[], Waiting] => {
    const given = new Set(idsOf(taken));
    const extra = Arr.filter(inbox, waitsToo(waiting, given));
    const batch = unreadAmong([...taken, ...extra])(inbox);
    const others = new Set(idsOf(extra));
    const queued = Arr.filter(waiting.queued, ({ message }) => !others.has(message.id));
    return [batch, withRun(batch)({ ...waiting, queued })];
  };
}

export {
  type During,
  type Heard,
  type Spawner,
  type Waiting,
  batchOf,
  doneRunning,
  idsOf,
  isMention,
  nothingWaiting,
  takeQueued,
  undeliveredAmong,
  unreadAmong,
  withHeard,
  withHeld,
  withInRun,
  withLeft,
  withRedelivered,
  withReleased,
  withRetried,
  withRun,
  withSpent,
};
