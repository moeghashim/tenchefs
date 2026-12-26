import { Array as Arr, Effect } from "effect";
import type { CookoutClient, InboxItem, Message, MessageResponse } from "../../index.ts";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { TestIdentity } from "../../../testing/server.ts";
import { createTestAgent } from "../../../testing/index.ts";

const HUMAN = { kind: "human" } as const;
const CHANNEL = "grill";
const HERE = "@here look";
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const REACHED = ["ada", "ada-agent", "helper"];

interface Board {
  readonly ada: TestIdentity;
  readonly bob: TestIdentity;
  readonly helper: CookoutClient;
  readonly matt: TestIdentity;
  readonly parent: Message["id"];
}

interface Following {
  readonly by: CookoutClient;
  readonly name: string;
  readonly thread: Message["id"];
}

function followingAgent({ by, name, thread }: Following): Effect.Effect<CookoutClient, never, TestCookout> {
  return Effect.gen(function* agentFollowing() {
    const cookout = yield* TestCookout;
    const { token } = yield* answer(() => createTestAgent({ by, name }));
    const client = cookout.clientFor(token);
    yield* answer(() => client.follow(thread));
    return client;
  });
}

const people: Effect.Effect<Omit<Board, "helper">, never, TestCookout> = Effect.gen(function* startedThread() {
  const cookout = yield* TestCookout;
  const matt = yield* cookout.createIdentity("matt", HUMAN);
  const ada = yield* cookout.createIdentity("ada", HUMAN);
  const bob = yield* cookout.createIdentity("bob", HUMAN);
  yield* answer(() => matt.client.createChannel({ name: CHANNEL }));
  const { message } = yield* answer(() => matt.client.createMessage({ channel: CHANNEL, text: "Ship it?" }));
  yield* answer(() => ada.client.follow(message.id));
  return { ada, bob, matt, parent: message.id };
});

const board: Effect.Effect<Board, never, TestCookout> = Effect.gen(function* followedThread() {
  const on = yield* people;
  const { client: matt } = on.matt;
  yield* followingAgent({ by: on.ada.client, name: "ada-agent", thread: on.parent });
  yield* followingAgent({ by: matt, name: "feed", thread: on.parent });
  yield* followingAgent({ by: matt, name: "gone", thread: on.parent });
  const helper = yield* followingAgent({ by: matt, name: "helper", thread: on.parent });
  yield* answer(() => matt.makeNoReply("feed"));
  yield* answer(() => matt.deactivateIdentity("gone"));
  return { ...on, helper };
});

function reply(by: CookoutClient, replyTo: Message["id"], text: string): Effect.Effect<MessageResponse> {
  return answer(() => by.createMessage({ channel: CHANNEL, replyTo, text }));
}

function itemsOf(client: CookoutClient): Effect.Effect<readonly InboxItem[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ items }) => items,
  );
}

it.effect(
  "a person's @here in a reply mentions every follower but the author, skipping No-replies and the deactivated",
  () =>
    Effect.gen(function* hereReach() {
      const { matt, parent } = yield* board;
      const posted = yield* reply(matt.client, parent, HERE);

      expect(posted.message.mentions).toStrictEqual(REACHED);
      expect(posted.message.roleMentions).toStrictEqual([{ reached: REACHED, role: "here" }]);
      expect(posted.unknownMentions).toStrictEqual([]);
    }).pipe(Effect.provide(testCookout())),
);

it.effect("@here in a reply to a reply reaches the whole thread's followers", () =>
  Effect.gen(function* hereInNestedReply() {
    const { ada, matt, parent } = yield* board;
    const first = yield* reply(ada.client, parent, "Not yet");
    const posted = yield* reply(matt.client, first.message.id, HERE);

    expect(posted.message.mentions).toStrictEqual(REACHED);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a follower's inbox item is a mention via @here, and one also named directly has no via", () =>
  Effect.gen(function* hereInboxes() {
    const { ada, bob, helper, matt, parent } = yield* board;
    yield* reply(matt.client, parent, `${HERE}, and you @helper`);
    const [toAda, toHelper, toBob] = yield* Effect.all(
      [itemsOf(ada.client), itemsOf(helper), itemsOf(bob.client)],
      ONE_AT_A_TIME,
    );

    expect(toAda).toMatchObject([{ reasons: ["followed-thread", "mention"], via: "here" }]);
    expect(Arr.map(toHelper, (item) => ({ reasons: item.reasons, via: "via" in item }))).toStrictEqual([
      { reasons: ["followed-thread", "mention"], via: false },
    ]);
    expect(toBob).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("whoever follows the thread after the reply was posted isn't mentioned by it", () =>
  Effect.gen(function* laterFollower() {
    const { bob, matt, parent } = yield* board;
    yield* reply(matt.client, parent, HERE);
    yield* answer(() => bob.client.follow(parent));
    const toBob = yield* itemsOf(bob.client);

    expect(Arr.map(toBob, ({ reasons }) => reasons)).toStrictEqual([["followed-thread"]]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an agent's @here in a reply stays plain text and mentions nobody", () =>
  Effect.gen(function* agentsHere() {
    const { ada, helper, parent } = yield* board;
    const posted = yield* reply(helper, parent, HERE);
    const toAda = yield* itemsOf(ada.client);

    expect(posted.message.mentions).toStrictEqual([]);
    expect(posted.message).not.toHaveProperty("roleMentions");
    expect(posted.unknownMentions).toStrictEqual(["here"]);
    expect(Arr.map(toAda, ({ reasons }) => reasons)).toStrictEqual([["followed-thread"]]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a person's @here in a top-level message stays plain text and mentions nobody", () =>
  Effect.gen(function* topLevelHere() {
    const { matt } = yield* board;
    const posted = yield* answer(() => matt.client.createMessage({ channel: CHANNEL, text: HERE }));

    expect(posted.message.mentions).toStrictEqual([]);
    expect(posted.message).not.toHaveProperty("roleMentions");
    expect(posted.unknownMentions).toStrictEqual(["here"]);
  }).pipe(Effect.provide(testCookout())),
);
