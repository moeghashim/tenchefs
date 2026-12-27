import { Array as Arr, Effect } from "effect";
import type { CookoutError, MessageId } from "../../index.ts";
import { TestCookout, answer, messageId, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { TestIdentity } from "../../../testing/server.ts";

const MISSING = 999;
const NOT_FOUND = 404;
const BOOT = "2026-01-01T00:00:00.000Z";
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const TEXT = "Which day?\nAny but Monday.";

interface Thread {
  readonly ann: TestIdentity;
  readonly parent: MessageId;
  readonly reply: MessageId;
}

const threadInGrill = Effect.gen(function* postThread() {
  const cookout = yield* TestCookout;
  const ann = yield* cookout.createIdentity("ann");
  yield* answer(() => cookout.client.createChannel({ name: "grill" }));
  const { message: parent } = yield* answer(() => ann.client.createMessage({ channel: "grill", text: TEXT }));
  const { message: reply } = yield* answer(() =>
    ann.client.createMessage({ channel: "grill", replyTo: parent.id, text: "Friday." }),
  );
  return { ann, parent: parent.id, reply: reply.id } satisfies Thread;
});

it.effect("a thread's summary is its top-level message's ID, channel and text, with no replies", () =>
  Effect.gen(function* summariseThread() {
    const { ann, parent, reply } = yield* threadInGrill;
    const summaries = yield* Effect.forEach(
      [parent, reply],
      (id) => answer(() => ann.client.getThreadSummary(id)),
      ONE_AT_A_TIME,
    );
    const summary = { thread: { channel: "grill", id: parent, text: TEXT } };

    expect(summaries).toStrictEqual([summary, summary]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a thread's summary has its title while titled and when it closed while closed", () =>
  Effect.gen(function* summariseTitledClosed() {
    const { ann, parent } = yield* threadInGrill;
    yield* answer(() => ann.client.setThreadTitle(parent, "Release day"));
    yield* answer(() => ann.client.closeThread(parent));
    const closed = yield* answer(() => ann.client.getThreadSummary(parent));
    yield* answer(() => ann.client.setThreadTitle(parent, ""));
    yield* answer(() => ann.client.reopenThread(parent));
    const reopened = yield* answer(() => ann.client.getThreadSummary(parent));

    expect([closed, reopened]).toStrictEqual([
      { thread: { channel: "grill", closedAt: BOOT, id: parent, text: TEXT, title: "Release day" } },
      { thread: { channel: "grill", id: parent, text: TEXT } },
    ]);
  }).pipe(Effect.provide(testCookout())),
);

const unseenThreads = Effect.gen(function* deleteThreadAndChannel() {
  const cookout = yield* TestCookout;
  const { ann, parent, reply } = yield* threadInGrill;
  yield* answer(() => cookout.client.createChannel({ name: "gone" }));
  const { message: hidden } = yield* answer(() => ann.client.createMessage({ channel: "gone", text: "Secret" }));
  yield* answer(() => cookout.client.deleteChannel("gone"));
  yield* answer(() => ann.client.deleteMessage(parent));
  return { ann, unseen: [messageId(MISSING), parent, reply, hidden.id] };
});

function refusalsOf(
  unseen: readonly MessageId[],
  read: (id: MessageId) => Promise<unknown>,
): Effect.Effect<readonly unknown[]> {
  return Effect.forEach(
    unseen,
    (id) =>
      Effect.map(
        refusal(() => read(id)),
        ({ code, message, status }: Readonly<CookoutError>) => ({ code, message, status }),
      ),
    ONE_AT_A_TIME,
  );
}

it.effect("the summary of a missing or deleted thread, or one in a deleted channel, is refused as the thread is", () =>
  Effect.gen(function* summariseUnseen() {
    const { ann, unseen } = yield* unseenThreads;
    const summaries = yield* refusalsOf(unseen, ann.client.getThreadSummary);
    const threads = yield* refusalsOf(unseen, ann.client.getThread);

    expect(summaries).toStrictEqual(threads);
    expect(summaries).toMatchObject(Arr.map(unseen, () => ({ code: "message_not_found", status: NOT_FOUND })));
  }).pipe(Effect.provide(testCookout())),
);
