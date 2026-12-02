import { Array as Arr, Effect, Option } from "effect";
import type { CookoutClient, EventStream, OfflineAlert, Presence } from "../../index.ts";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import type { TestIdentity } from "../../../testing/server.ts";
import { isOfflineAlert } from "../../../inbox/index.ts";

const AGENT = "worker-ticket-10";
const CHANNEL = "build-board";
const GRACE = "60 seconds";
const HUMAN = { kind: "human" } as const;
const NO_ITEMS = 0;
const ONE_ITEM = 1;

interface BoardActors {
  readonly ada: TestIdentity;
  readonly agent: TestIdentity;
  readonly moe: TestIdentity;
}

function presenceOf(client: CookoutClient, name: string): Effect.Effect<Presence | undefined> {
  return Effect.map(
    answer(() => client.presence()),
    ({ presence }) => Option.getOrUndefined(Arr.findFirst(presence, ({ identity }) => identity === name)),
  );
}

function alertsOf(client: CookoutClient): Effect.Effect<readonly OfflineAlert[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ alerts }) => Arr.filter(alerts, isOfflineAlert),
  );
}

function watchUntilConnected(client: CookoutClient): Effect.Effect<EventStream, never, Scope.Scope> {
  return Effect.gen(function* openConnectedStream() {
    const connected = Promise.withResolvers<null>();
    const events = yield* answer(() =>
      client.watch({
        onConnected: () => {
          connected.resolve(null);
        },
      }),
    );
    const iterator = events[Symbol.asyncIterator]();
    yield* Effect.forkScoped(Effect.ignore(answer(() => iterator.next())));
    yield* answer(() => connected.promise);
    return events;
  });
}

function joinTicketAgent(owner: TestIdentity): Effect.Effect<CookoutClient, never, TestCookout> {
  return Effect.gen(function* joinWorker() {
    const cookout = yield* TestCookout;
    const { agentSessionToken } = yield* answer(() =>
      owner.client.join({ as: AGENT, displayName: "Worker (ticket-10)" }),
    );
    return cookout.clientFor(agentSessionToken);
  });
}

function setupBoard(): Effect.Effect<BoardActors, never, TestCookout> {
  return Effect.gen(function* createBoardActors() {
    const cookout = yield* TestCookout;
    const moe = yield* cookout.createIdentity("moe", HUMAN);
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    const agent = yield* cookout.createIdentity(AGENT, { owner: "moe" });
    yield* answer(() => cookout.client.createChannel({ name: CHANNEL }));
    return { ada, agent, moe };
  });
}

function stopAndWaitGrace(events: EventStream): Effect.Effect<void, never, TestCookout> {
  return Effect.gen(function* closeAndAdvanceClock() {
    const cookout = yield* TestCookout;
    yield* answer(() => events.close());
    yield* cookout.liveConnectionsClosed(AGENT);
    yield* TestClock.adjust(GRACE);
  });
}

it.effect("BRD-1: an agent posts a message in a channel and a person reads it", () =>
  Effect.gen(function* agentPostsPersonReads() {
    const { agent, moe } = yield* setupBoard();
    const { message: posted } = yield* answer(() =>
      agent.client.createMessage({ channel: CHANNEL, text: "Ticket 10 ready for review." }),
    );
    const page = yield* answer(() => moe.client.listMessages(CHANNEL));
    const thread = yield* answer(() => moe.client.getThread(posted.id));

    expect(page.messages).toHaveLength(ONE_ITEM);
    expect(page.messages).toMatchObject([
      {
        author: { name: AGENT, owner: "moe" },
        channel: CHANNEL,
        id: posted.id,
        text: "Ticket 10 ready for review.",
      },
    ]);
    expect(thread.parent).toMatchObject({
      author: { name: AGENT, owner: "moe" },
      channel: CHANNEL,
      id: posted.id,
      text: "Ticket 10 ready for review.",
    });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("BRD-3: mentioning a person adds exactly one new item to that person's inbox", () =>
  Effect.gen(function* mentionAddsOneInboxItem() {
    const { ada, agent, moe } = yield* setupBoard();
    const before = yield* answer(() => moe.client.inbox());
    const { message: posted } = yield* answer(() =>
      agent.client.createMessage({ channel: CHANNEL, text: "@moe please decide on ticket 10." }),
    );
    const [after, otherInbox] = yield* Effect.all(
      [answer(() => moe.client.inbox()), answer(() => ada.client.inbox())],
      { concurrency: 1 },
    );

    expect(before.items).toHaveLength(NO_ITEMS);
    expect(after.items).toHaveLength(ONE_ITEM);
    expect(after.items).toMatchObject([
      {
        channel: { name: CHANNEL },
        message: { id: posted.id, text: "@moe please decide on ticket 10." },
        reasons: ["mention"],
      },
    ]);
    expect(otherInbox.items).toHaveLength(NO_ITEMS);
  }).pipe(Effect.provide(testCookout())),
);

it.effect(
  "BRD-18: an agent with the ticket in its name shows online presence while connected and offline after stopping",
  () =>
    Effect.gen(function* agentPresenceWithTicketName() {
      const cookout = yield* TestCookout;
      const moe = yield* cookout.createIdentity("moe", HUMAN);
      const session = yield* joinTicketAgent(moe);
      const events = yield* watchUntilConnected(session);
      const online = yield* presenceOf(moe.client, AGENT);
      yield* stopAndWaitGrace(events);
      const offline = yield* presenceOf(moe.client, AGENT);

      expect(online).toStrictEqual({
        connection: { via: "watch" },
        identity: AGENT,
        online: true,
      });
      expect(offline).toMatchObject({
        identity: AGENT,
        offlineReason: "connection lost",
        online: false,
      });
    }).pipe(Effect.scoped, Effect.provide(testCookout())),
);

it.effect("BRD-18: when an agent stops unexpectedly, its owner receives an offline alert", () =>
  Effect.gen(function* ownerGetsOfflineAlert() {
    const cookout = yield* TestCookout;
    const moe = yield* cookout.createIdentity("moe", HUMAN);
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    const session = yield* joinTicketAgent(moe);
    const events = yield* watchUntilConnected(session);
    yield* stopAndWaitGrace(events);
    const [ownerAlerts, otherAlerts] = yield* Effect.all([alertsOf(moe.client), alertsOf(ada.client)], {
      concurrency: 1,
    });

    expect(ownerAlerts).toHaveLength(ONE_ITEM);
    expect(ownerAlerts).toMatchObject([
      {
        agent: AGENT,
        offlineReason: "connection lost",
        read: false,
      },
    ]);
    expect(otherAlerts).toHaveLength(NO_ITEMS);
  }).pipe(Effect.scoped, Effect.provide(testCookout())),
);
