import { Array as Arr, Effect, Option } from "effect";
import type { CookoutClient, InboxResponse, Message, Nudge, NudgeId } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";
import type { TestIdentity } from "../../../testing/server.ts";

type Wait = `${number} days` | `${number} millis`;

interface Shown {
  readonly kind: Nudge["kind"];
  readonly thread: Message["id"];
}

const A_MOMENT = "1 millis";
const HUMAN = { kind: "human" } as const;
const ONE = 1;
const SETTLE = "30 millis";
const JUST_UNDER_THREE_DAYS = "259199999 millis";
const JUST_UNDER_SEVEN_DAYS = "604799999 millis";

const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep(SETTLE));

function quietFor(wait: Wait): Effect.Effect<void> {
  return Effect.andThen(Effect.andThen(settled, TestClock.adjust(wait)), settled);
}

function unreadNudges(client: CookoutClient): Effect.Effect<readonly Shown[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ nudges }) => Arr.map(nudges, ({ kind, parent }) => ({ kind, thread: parent.id })),
  );
}

function nudgesOnceThere(client: CookoutClient, kind: Nudge["kind"]): Effect.Effect<readonly Shown[]> {
  return Effect.repeat(unreadNudges(client), { until: (nudges) => Arr.some(nudges, (nudge) => nudge.kind === kind) });
}

function hasNudge({ nudges }: InboxResponse): boolean {
  return nudges.length >= ONE;
}

function firstNudgeId({ nudges }: InboxResponse): NudgeId {
  return Option.getOrThrow(Option.map(Arr.head(nudges), ({ id }) => id));
}

function firstNudge(ada: TestIdentity): Effect.Effect<NudgeId> {
  const inbox = answer(() => ada.client.inbox());
  return Effect.map(Effect.andThen(quietFor("3 days"), Effect.repeat(inbox, { until: hasNudge })), firstNudgeId);
}

const snoozedBoard = Effect.gen(function* openBoard() {
  const cookout = yield* TestCookout;
  const ada = yield* cookout.createIdentity("ada", HUMAN);
  const bob = yield* cookout.createIdentity("bob", HUMAN);
  yield* answer(() => ada.client.createChannel({ name: "grill" }));
  const { message } = yield* answer(() => ada.client.createMessage({ channel: "grill", text: "who owns this?" }));
  const id = yield* firstNudge(ada);
  const notBobs = yield* refusal(() => bob.client.snoozeNudge(id));
  const { nudge } = yield* answer(() => ada.client.snoozeNudge(id));
  return { ada, bob, id, notBobs, nudge, thread: message };
});

it.effect("a snooze reads the nudge and answers it, and another identity's snooze is 404", () =>
  Effect.gen(function* snoozeReads() {
    const { ada, id, notBobs, nudge } = yield* snoozedBoard;
    const left = yield* unreadNudges(ada.client);

    expect([notBobs.code, nudge.id, nudge.read, left]).toStrictEqual(["nudge_not_found", id, true, []]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("after a snooze the next nudge is a first one 3 days on, and the second comes 7 days after it", () =>
  Effect.gen(function* snoozeRestarts() {
    const { ada, thread } = yield* snoozedBoard;
    const justUnder = yield* Effect.andThen(quietFor(JUST_UNDER_THREE_DAYS), unreadNudges(ada.client));
    const first = yield* Effect.andThen(quietFor(A_MOMENT), nudgesOnceThere(ada.client, "first"));
    const beforeSecond = yield* Effect.andThen(quietFor(JUST_UNDER_SEVEN_DAYS), unreadNudges(ada.client));
    const second = yield* Effect.andThen(quietFor(A_MOMENT), nudgesOnceThere(ada.client, "second"));
    const firstShown = { kind: "first", thread: thread.id } as const;

    expect([justUnder, first, beforeSecond, second]).toStrictEqual([
      [],
      [firstShown],
      [firstShown],
      [firstShown, { kind: "second", thread: thread.id }],
    ]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a reply after a snooze restarts the quiet spell from the reply", () =>
  Effect.gen(function* replyAfterSnooze() {
    const { ada, bob, thread } = yield* snoozedBoard;
    yield* quietFor("1 days");
    yield* answer(() => bob.client.createMessage({ channel: "grill", replyTo: thread.id, text: "on it" }));
    const justUnder = yield* Effect.andThen(quietFor(JUST_UNDER_THREE_DAYS), unreadNudges(ada.client));
    const next = yield* Effect.andThen(quietFor(A_MOMENT), nudgesOnceThere(ada.client, "first"));

    expect([justUnder, next]).toStrictEqual([[], [{ kind: "first", thread: thread.id }]]);
  }).pipe(Effect.provide(testCookout())),
);
