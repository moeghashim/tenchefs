import type {
  CookoutClient,
  MessageId,
  ThreadSummary,
  TopLevelMessage,
  TopLevelMessageResponse,
} from "../../sdk/index.ts";
import { adminClient, bounce, opened, postedIn, repliedTo } from "./held-store.ts";
import { expect, it, onTestFinished, vi } from "vitest";
import type { BoardStore } from "../index.ts";
import type { Mock } from "vitest";
import type { Opened } from "./held-store.ts";
import { threadSummaryOf } from "../index.ts";

const THREE = 3;
const DOWN = new Error("down");
const TITLE = "Release day";

interface Counted {
  readonly client: CookoutClient;
  readonly reads: readonly MessageId[];
}

type Read = CookoutClient["getThreadSummary"];

function counting(read: Read = adminClient().getThreadSummary): Counted {
  const reads: MessageId[] = [];
  return {
    client: {
      ...adminClient(),
      getThreadSummary: async (id) => {
        reads.push(id);
        const summary = await read(id);
        return summary;
      },
    },
    reads,
  };
}

function shownIn(store: BoardStore, id: MessageId): () => void {
  const hide = store.threadSummaries.subscribeShowing(id)(vi.fn<() => void>());
  onTestFinished(hide);
  return hide;
}

function summaryIn(store: BoardStore, id: MessageId): ThreadSummary | null {
  return threadSummaryOf(id)(store.snapshot());
}

async function settled(store: BoardStore, id: MessageId, expected: unknown): Promise<void> {
  await vi.waitFor(() => {
    expect(summaryIn(store, id)).toStrictEqual(expected);
  });
}

function failingSecond(): Mock<Read> {
  const { getThreadSummary } = adminClient();
  return vi.fn<Read>(getThreadSummary).mockImplementationOnce(getThreadSummary).mockRejectedValueOnce(DOWN);
}

it("reads a thread's summary once however many show it, and not again when it shows again", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { channel, id, text } = await postedIn("store-summary-once");
  const { client, reads } = counting();
  const { store } = opened({ client });
  const hides = [shownIn(store, id), shownIn(store, id), shownIn(store, id)];
  await settled(store, id, { channel, id, text });
  for (const hide of hides) {
    hide();
  }
  shownIn(store, id);

  expect(reads).toStrictEqual([id]);
});

interface Following {
  readonly hand: Opened["hand"];
  readonly store: BoardStore;
  readonly reads: readonly MessageId[];
  readonly summary: ThreadSummary;
  readonly hide: () => void;
}

async function followed(name: string): Promise<Following> {
  const { channel, id, text } = await postedIn(name);
  const { client, reads } = counting();
  const { hand, store } = opened({ client });
  const hide = shownIn(store, id);
  const summary = { channel, id, text };
  await settled(store, id, summary);
  return { hand, hide, reads, store, summary };
}

async function heardChange(hand: Opened["hand"], change: Promise<TopLevelMessageResponse>): Promise<TopLevelMessage> {
  const { message } = await change;
  hand.send({ parent: message, type: "thread" });
  return message;
}

it("follows the thread's title and closing live, with no other read", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { hand, reads, store, summary } = await followed("store-summary-live");
  await heardChange(hand, adminClient().setThreadTitle(summary.id, TITLE));

  expect(summaryIn(store, summary.id)).toStrictEqual({ ...summary, title: TITLE });

  const { closedAt } = await heardChange(hand, adminClient().closeThread(summary.id));

  expect(summaryIn(store, summary.id)).toStrictEqual({ ...summary, closedAt, title: TITLE });
  expect(reads).toStrictEqual([summary.id]);
});

it("drops the closing and title once the thread is reopened and untitled live", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { hand, store, summary } = await followed("store-summary-reopened");
  await heardChange(hand, adminClient().setThreadTitle(summary.id, TITLE));
  await heardChange(hand, adminClient().closeThread(summary.id));
  await heardChange(hand, adminClient().reopenThread(summary.id));
  await heardChange(hand, adminClient().setThreadTitle(summary.id, ""));

  expect(summaryIn(store, summary.id)).toStrictEqual(summary);
});

it("drops the summary of a thread deleted live", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { hand, reads, store, summary } = await followed("store-summary-deleted");
  const { message } = await adminClient().deleteMessage(summary.id);
  hand.send({ message, type: "message-deleted" });

  expect([summaryIn(store, summary.id), reads]).toStrictEqual([null, [summary.id]]);
});

it("keeps the same summary through its replies and events about other threads", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { hand, store, summary } = await followed("store-summary-same");
  const before = summaryIn(store, summary.id);
  const { parent } = await adminClient().getThread(summary.id);
  const other = await postedIn("store-summary-same-other");
  const reply = await repliedTo({ parent });
  for (const event of [
    { message: reply, type: "message" },
    { parent, type: "thread" },
    { parent: { ...other, title: TITLE }, type: "thread" },
    { message: reply, type: "message-deleted" },
  ] as const) {
    hand.send(event);
  }

  expect(summaryIn(store, summary.id)).toBe(before);
});

it("reads a shown thread's summary again on a link back", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { hand, reads, store, summary } = await followed("store-summary-back");
  const { id } = summary;
  await adminClient().setThreadTitle(id, TITLE);
  bounce(hand);
  await settled(store, id, { ...summary, title: TITLE });

  expect(reads).toStrictEqual([id, id]);
});

it("reads a summary nobody shows on a link back only once it shows again, and drops it if the thread has gone", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { hand, hide, reads, store, summary } = await followed("store-summary-hidden");
  hide();
  await adminClient().deleteMessage(summary.id);
  bounce(hand);

  expect([summaryIn(store, summary.id), reads]).toStrictEqual([summary, [summary.id]]);

  shownIn(store, summary.id);
  await settled(store, summary.id, null);
});

it("keeps what it shows when a read again can't reach the server, and reads once more when it next shows", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { channel, id, text } = await postedIn("store-summary-unreachable");
  const read = failingSecond();
  const { hand, store } = opened({ client: { ...adminClient(), getThreadSummary: read } });
  const hide = shownIn(store, id);
  await settled(store, id, { channel, id, text });
  bounce(hand);
  hide();
  await vi.waitFor(() => {
    shownIn(store, id)();

    expect(read).toHaveBeenCalledTimes(THREE);
  });

  expect(summaryIn(store, id)).toStrictEqual({ channel, id, text });
});
