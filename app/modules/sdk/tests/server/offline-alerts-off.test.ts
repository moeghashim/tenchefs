import { Array as Arr, Effect, Option } from "effect";
import type { CookoutClient, EventStream, JoinRequest, OfflineAlert, Presence } from "../../index.ts";
import { SERVER_ERROR, failed, board as triggerBoard } from "./trigger-board.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import type { TestCookoutService, TestIdentity } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import { isOfflineAlert } from "../../../inbox/index.ts";

const AGENT = "triage";
const HUMAN = { kind: "human" } as const;
const AS_AGENT: JoinRequest = { as: AGENT };
const GRACE = "60 seconds";
const DROPPED_AT = "2026-01-01T00:00:00.000Z";

interface Board {
  readonly cookout: TestCookoutService;
  readonly matt: TestIdentity;
  readonly ada: TestIdentity;
  readonly agent: TestIdentity;
}

const board: Effect.Effect<Board, never, TestCookout> = Effect.gen(function* mattHisAgentAndAda() {
  const cookout = yield* TestCookout;
  const matt = yield* cookout.createIdentity("matt", HUMAN);
  const ada = yield* cookout.createIdentity("ada", HUMAN);
  const agent = yield* cookout.createIdentity(AGENT, { owner: "matt" });
  return { ada, agent, cookout, matt };
});

function watching(client: CookoutClient): Effect.Effect<EventStream, never, Scope.Scope> {
  return Effect.gen(function* watchUntilConnected() {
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

function dropped({ cookout, matt }: Board): Effect.Effect<void, never, Scope.Scope> {
  return Effect.gen(function* joinWatchThenDrop() {
    const { agentSessionToken } = yield* answer(() => matt.client.join(AS_AGENT));
    const events = yield* watching(cookout.clientFor(agentSessionToken));
    yield* answer(() => events.close());
    yield* cookout.liveConnectionsClosed(AGENT);
    yield* TestClock.adjust(GRACE);
  });
}

function alertsOf(client: CookoutClient): Effect.Effect<readonly OfflineAlert[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ alerts }) => Arr.filter(alerts, isOfflineAlert),
  );
}

function presenceOf(client: CookoutClient): Effect.Effect<Presence | undefined> {
  return Effect.map(
    answer(() => client.presence()),
    ({ presence }) => Option.getOrUndefined(Arr.findFirst(presence, ({ identity }) => identity === AGENT)),
  );
}

const offline = { identity: AGENT, lastSeenAt: DROPPED_AT, offlineReason: "connection lost", online: false };

it.effect("offline alerts are on by default: the agent shows no setting, and an unexpected drop raises an alert", () =>
  Effect.gen(function* onByDefault() {
    const watched = yield* board;
    const shown = yield* answer(() => watched.ada.client.getIdentity(AGENT));
    yield* dropped(watched);
    const alerts = yield* alertsOf(watched.matt.client);
    const presence = yield* presenceOf(watched.matt.client);

    expect(shown.identity).not.toHaveProperty("offlineAlerts");
    expect(alerts).toMatchObject([{ agent: AGENT, offlineReason: "connection lost", read: false }]);
    expect(presence).toStrictEqual({ ...offline, warning: true });
  }).pipe(Effect.scoped, Effect.provide(testCookout())),
);

it.effect("the owner turns offline alerts off, everyone sees it off, and turning them on shows no setting again", () =>
  Effect.gen(function* offThenOn() {
    const watched = yield* board;
    const turned = yield* answer(() => watched.matt.client.turnOffOfflineAlerts(AGENT));
    const seen = yield* answer(() => watched.ada.client.getIdentity(AGENT));
    const back = yield* answer(() => watched.matt.client.turnOnOfflineAlerts(AGENT));

    expect(turned.identity).toMatchObject({ kind: "agent", name: AGENT, offlineAlerts: false, owner: "matt" });
    expect(seen.identity).toStrictEqual(turned.identity);
    expect(back.identity).not.toHaveProperty("offlineAlerts");
  }).pipe(Effect.provide(testCookout())),
);

it.effect(
  "with offline alerts off, an unexpected drop raises no alert and no warning, though the agent is offline",
  () =>
    Effect.gen(function* offRaisesNothing() {
      const watched = yield* board;
      yield* answer(() => watched.matt.client.turnOffOfflineAlerts(AGENT));
      yield* dropped(watched);
      const alerts = yield* alertsOf(watched.matt.client);
      const presence = yield* presenceOf(watched.matt.client);

      expect(alerts).toStrictEqual([]);
      expect(presence).toStrictEqual(offline);
    }).pipe(Effect.scoped, Effect.provide(testCookout())),
);

it.effect("with offline alerts off, a failing trigger URL raises no alert and no warning", () =>
  Effect.gen(function* offSilencesTriggers() {
    const on = yield* triggerBoard;
    yield* answer(() => on.matt.client.turnOffOfflineAlerts(AGENT));
    yield* on.cookout.triggers.answerNext([{ status: SERVER_ERROR }]);
    yield* on.mentionSettling(failed);
    const inbox = yield* on.inbox;
    const presence = yield* on.presence;

    expect(Arr.filter(inbox.alerts, isOfflineAlert)).toStrictEqual([]);
    expect(Option.getOrUndefined(presence)).not.toHaveProperty("warning");
  }).pipe(Effect.provide(testCookout({ triggers: "scripted" }))),
);

it.effect("only the agent's owner turns its offline alerts off or on: not an admin, another person or the agent", () =>
  Effect.gen(function* whoMay() {
    const { ada, agent, cookout } = yield* board;
    const refused = yield* Effect.all(
      [
        refusal(() => cookout.client.turnOffOfflineAlerts(AGENT)),
        refusal(() => ada.client.turnOffOfflineAlerts(AGENT)),
        refusal(() => agent.client.turnOnOfflineAlerts(AGENT)),
      ],
      { concurrency: 1 },
    );
    const notOwner = { code: "not_owner", message: `Only the human who owns ${AGENT} can do this.`, status: 403 };

    expect(refused).toMatchObject([notOwner, notOwner, notOwner]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a human has no offline alerts setting, and an unknown name is a 404", () =>
  Effect.gen(function* onlyAgents() {
    const { matt } = yield* board;
    const human = yield* refusal(() => matt.client.turnOffOfflineAlerts("matt"));
    const unknown = yield* refusal(() => matt.client.turnOffOfflineAlerts("nobody"));

    expect(human).toMatchObject({
      code: "identity_kind",
      message: "matt is a human identity; only an agent has offline alerts.",
      status: 403,
    });
    expect(unknown).toMatchObject({ code: "identity_not_found", status: 404 });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("turning offline alerts off clears the agent's current alert: out of the owner's inbox, and no warning", () =>
  Effect.gen(function* offClears() {
    const watched = yield* board;
    yield* dropped(watched);
    const before = yield* alertsOf(watched.matt.client);
    yield* answer(() => watched.matt.client.turnOffOfflineAlerts(AGENT));
    const after = yield* alertsOf(watched.matt.client);
    const presence = yield* presenceOf(watched.matt.client);

    expect(before).toMatchObject([{ agent: AGENT, read: false }]);
    expect(after).toStrictEqual([]);
    expect(presence).toStrictEqual(offline);
  }).pipe(Effect.scoped, Effect.provide(testCookout())),
);
