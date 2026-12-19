import { Array as Arr, Effect } from "effect";
import type { CookoutClient, InboxItem, InboxResponse, MessageResponse } from "../../index.ts";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import type { TestCookoutService, TestIdentity } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";
import { createTestAgent } from "../../../testing/index.ts";

const HUMAN = { kind: "human" } as const;
const ROLE = "reviewers";
const LOOK = `@${ROLE} look`;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const SETTLE = "30 millis";
const MEMBERS = ["matt", "ada", "bob", "matt-agent", "ada-agent", "feed", "worker"];
const REACHED = ["ada", "matt-agent", "worker"];

interface People {
  readonly cookout: TestCookoutService;
  readonly matt: TestIdentity;
  readonly ada: TestIdentity;
}

interface Board extends People {
  readonly mattAgent: CookoutClient;
  readonly adaAgent: CookoutClient;
}

const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep(SETTLE));

function agentOf({ cookout }: People, by: CookoutClient, name: string): Effect.Effect<CookoutClient> {
  return Effect.map(
    answer(() => createTestAgent({ by, name })),
    ({ token }) => cookout.clientFor(token),
  );
}

const people: Effect.Effect<People, never, TestCookout> = Effect.gen(function* boardPeople() {
  const cookout = yield* TestCookout;
  const matt = yield* cookout.createIdentity("matt", HUMAN);
  const ada = yield* cookout.createIdentity("ada", HUMAN);
  yield* cookout.createIdentity("bob", HUMAN);
  yield* answer(() => matt.client.createChannel({ name: "grill" }));
  return { ada, cookout, matt };
});

function withAgents(on: People): Effect.Effect<Board> {
  return Effect.gen(function* boardAgents() {
    const mattAgent = yield* agentOf(on, on.matt.client, "matt-agent");
    const adaAgent = yield* agentOf(on, on.ada.client, "ada-agent");
    yield* agentOf(on, on.matt.client, "feed");
    yield* answer(() => on.matt.client.makeNoReply("feed"));
    yield* answer(() => createTestAgent({ broughtIn: true, by: mattAgent, name: "worker" }));
    return { ...on, adaAgent, mattAgent };
  });
}

function withRole({ cookout }: People): Effect.Effect<void> {
  return Effect.gen(function* boardRole() {
    yield* answer(() => cookout.client.createRole({ name: ROLE }));
    yield* Effect.forEach(MEMBERS, (member) => answer(() => cookout.client.addRoleMember(ROLE, member)), ONE_AT_A_TIME);
    yield* answer(() => cookout.client.deactivateIdentity("bob"));
  });
}

const board: Effect.Effect<Board, never, TestCookout> = people.pipe(Effect.flatMap(withAgents), Effect.tap(withRole));

function post(by: CookoutClient, text: string): Effect.Effect<MessageResponse> {
  return answer(() => by.createMessage({ channel: "grill", text }));
}

function itemsOf(client: CookoutClient): Effect.Effect<InboxResponse["items"]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ items }) => items,
  );
}

function shown({ message, reasons, via }: InboxItem): object {
  return { reasons, text: message.text, via };
}

function viaRole(text: string): readonly object[] {
  return [{ reasons: ["mention"], text, via: ROLE }];
}

it.effect("a role mentions its active people and the author's own agents in it, each once, and records whom", () =>
  Effect.gen(function* roleReach() {
    const { matt } = yield* board;
    const posted = yield* post(matt.client, LOOK);

    expect(posted.message.mentions).toStrictEqual(REACHED);
    expect(posted.message.roleMentions).toStrictEqual([{ reached: REACHED, role: ROLE }]);
    expect(posted.unknownMentions).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a person and an agent a role reaches get a mention via it; another owner's agent and the author don't", () =>
  Effect.gen(function* roleInboxes() {
    const { ada, adaAgent, matt, mattAgent } = yield* board;
    yield* post(matt.client, LOOK);
    const [toAda, toMattAgent, toAdaAgent, toMatt] = yield* Effect.all(
      [itemsOf(ada.client), itemsOf(mattAgent), itemsOf(adaAgent), itemsOf(matt.client)],
      ONE_AT_A_TIME,
    );

    expect(Arr.map(toAda, shown)).toStrictEqual(viaRole(LOOK));
    expect(Arr.map(toMattAgent, shown)).toStrictEqual(viaRole(LOOK));
    expect([toAdaAgent, toMatt]).toStrictEqual([[], []]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a member also named directly gets one mention without via, and history items carry via", () =>
  Effect.gen(function* directWins() {
    const { ada, matt, mattAgent } = yield* board;
    yield* post(matt.client, `${LOOK}, and you @ada`);
    const [toAda, history] = yield* Effect.all(
      [itemsOf(ada.client), answer(() => mattAgent.inboxHistory())],
      ONE_AT_A_TIME,
    );

    expect(Arr.map(toAda, (item) => ({ reasons: item.reasons, via: "via" in item }))).toStrictEqual([
      { reasons: ["mention"], via: false },
    ]);
    expect(history.items).toMatchObject([{ reasons: ["mention"], via: ROLE }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("every identity a role reaches follows the thread", () =>
  Effect.gen(function* reachedFollow() {
    const { ada, matt, mattAgent } = yield* board;
    const posted = yield* post(matt.client, LOOK);
    const [byAda, byMattAgent] = yield* Effect.all(
      [answer(() => ada.client.getThread(posted.message.id)), answer(() => mattAgent.getThread(posted.message.id))],
      ONE_AT_A_TIME,
    );

    expect([byAda.following, byMattAgent.following]).toStrictEqual([true, true]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("@my-agents reaches the author's active agents that no agent brought in", () =>
  Effect.gen(function* myAgents() {
    const { matt } = yield* board;
    const posted = yield* post(matt.client, "@my-agents standup");

    expect(posted.message.mentions).toStrictEqual(["matt-agent"]);
    expect(posted.message.roleMentions).toStrictEqual([{ reached: ["matt-agent"], role: "my-agents" }]);
    expect(posted.unknownMentions).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("@my-agents from an agent reaches nobody and is still no unknown mention", () =>
  Effect.gen(function* agentsMyAgents() {
    const { mattAgent } = yield* board;
    const posted = yield* post(mattAgent, "@my-agents standup");

    expect(posted.message.mentions).toStrictEqual([]);
    expect(posted.message.roleMentions).toStrictEqual([{ reached: [], role: "my-agents" }]);
    expect(posted.unknownMentions).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("changing a role's members or name after posting changes nothing the message reached", () =>
  Effect.gen(function* keptAsPosted() {
    const { ada, cookout, matt } = yield* board;
    const posted = yield* post(matt.client, LOOK);
    yield* answer(() => cookout.client.removeRoleMember(ROLE, "ada"));
    yield* answer(() => cookout.client.renameRole(ROLE, { name: "approvers" }));
    const thread = yield* answer(() => ada.client.getThread(posted.message.id));
    const toAda = yield* itemsOf(ada.client);

    expect(thread.parent.mentions).toStrictEqual(posted.message.mentions);
    expect(thread.parent.roleMentions).toStrictEqual(posted.message.roleMentions);
    expect(Arr.map(toAda, shown)).toStrictEqual(viaRole(LOOK));
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a role that reaches nobody is never an unknown mention, and a message with no role records none", () =>
  Effect.gen(function* emptyRole() {
    const { cookout, matt } = yield* board;
    yield* answer(() => cookout.client.createRole({ name: "nobody-yet" }));
    const posted = yield* post(matt.client, "@nobody-yet and @nobody-at-all");
    const plain = yield* post(matt.client, "@ada hi");

    expect(posted.message.roleMentions).toStrictEqual([{ reached: [], role: "nobody-yet" }]);
    expect(posted.unknownMentions).toStrictEqual(["nobody-at-all"]);
    expect(plain.message).not.toHaveProperty("roleMentions");
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a Scheduled message's run mentions every identity its roles reach", () =>
  Effect.gen(function* scheduledRole() {
    const { ada, matt } = yield* board;
    yield* answer(() =>
      matt.client.createScheduledMessage({ channel: "grill", cron: "0 9 * * *", text: LOOK, timeZone: "UTC" }),
    );
    yield* Effect.andThen(Effect.andThen(settled, TestClock.adjust("9 hours")), settled);
    const toAda = yield* itemsOf(ada.client);

    expect(Arr.map(toAda, shown)).toStrictEqual(viaRole(LOOK));
  }).pipe(Effect.provide(testCookout())),
);
