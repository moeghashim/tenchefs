import { Array as Arr, Effect, Option } from "effect";
import type { BackgroundAgent, CommandLineNeeds, FakeClaudeLine, TestCookout } from "../../../testing/server.ts";
import {
  ackAs,
  answer,
  backgroundAgent,
  commandLineServices,
  eventsOfKind,
  mention,
  parseLine,
  runCookout,
  runnerEventsIn,
  testCookout,
  untilEvents,
  untilEventsNow,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { MessageId } from "../../../messages/index.ts";
import type { Presence } from "../../../sdk/index.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import { isOfflineAlert } from "../../../inbox/index.ts";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;
type Mark = BackgroundAgent["claude"]["mark"] extends (name: infer Name) => unknown ? Name : never;

const BRIGID = "brigid";
const ONE = 1;
const TWO = 2;
const A_MINUTE = "60 seconds";
const SESSION = "session-brigid";
const STOP = ["stop", "session-"];
const RESUMED = "resumed";
const STARTED_FRESH = "started fresh";
const NOT_RECOVERED = "not recovered";
const NOT_STEPS = new Set(["delivered-live", "exit", "fell-back", "mention", "skip", "wake-run-memory-uncapped"]);
const NEW_ID = /^[\da-f]{8}-[\da-f-]{27}$/u;
const THREE = 3;
const IN_ORDER = { concurrency: 1 } as const;
const oneMinute = Effect.andThen(TestClock.adjust("1 minute"), TestClock.withLive(Effect.sleep("5 millis")));
const minutesPass = Effect.forever(oneMinute);

interface Stuck {
  readonly id: MessageId;
  readonly live: BackgroundAgent;
}

function refusing(marks: readonly Mark[]): Effect.Effect<Stuck, never, Needs> {
  return Effect.gen(function* openSessionThatRefuses() {
    const live = yield* backgroundAgent({});
    yield* wokenOnce(live);
    yield* Effect.forEach(["deaf" as const, ...marks], live.claude.mark, { ...IN_ORDER, discard: true });
    yield* live.claude.until("deaf");
    const id = yield* mention({ ada: live.on.ada, text: "@brigid are you stuck?" });
    yield* untilEventsNow({ live, type: "live-retry" });
    return { id, live };
  });
}

function refusedTwice(marks: readonly Mark[], ending: string): Effect.Effect<Stuck, never, Needs> {
  return Effect.gen(function* aMinuteLater() {
    const stuck = yield* refusing(marks);
    yield* TestClock.adjust(A_MINUTE);
    yield* untilEventsNow({ live: stuck.live, type: ending });
    return stuck;
  });
}

function stepsIn(live: BackgroundAgent): Effect.Effect<readonly string[], never, Needs> {
  return Effect.map(runnerEventsIn(live.on), (events) => {
    const types = Arr.map(events, ({ type }) => type);
    const from = Arr.takeWhile(types, (type) => type !== "live-retry").length;
    return Arr.filter(Arr.drop(types, from), (type) => !NOT_STEPS.has(type));
  });
}

function alertsOf({ on }: BackgroundAgent): Effect.Effect<readonly string[]> {
  return Effect.map(
    answer(() => on.ada.client.inbox()),
    ({ alerts }) =>
      Arr.map(Arr.filter(alerts, isOfflineAlert), ({ agent, recovery = "none" }) => `${agent}: ${recovery}`),
  );
}

function presenceOf({ on }: BackgroundAgent): Effect.Effect<Option.Option<Presence>> {
  return Effect.map(
    answer(() => on.ada.client.presence()),
    ({ presence }) => Arr.findFirst(presence, ({ identity }) => identity === BRIGID),
  );
}

function linesOf({ claude }: BackgroundAgent, wanted: string): Effect.Effect<readonly FakeClaudeLine[]> {
  return Effect.map(
    claude.lines,
    Arr.filter(({ event }) => event === wanted),
  );
}

interface Found {
  readonly alerts: readonly string[];
  readonly presence: Option.Option<Presence>;
  readonly starts: readonly FakeClaudeLine[];
  readonly steps: readonly string[];
  readonly stops: readonly FakeClaudeLine["flags"][];
}

function foundIn(live: BackgroundAgent): Effect.Effect<Found, never, Needs> {
  return Effect.all(
    {
      alerts: alertsOf(live),
      presence: presenceOf(live),
      starts: linesOf(live, "start"),
      steps: stepsIn(live),
      stops: Effect.map(
        linesOf(live, "stop"),
        Arr.map(({ flags }) => flags),
      ),
    },
    IN_ORDER,
  );
}

function lastStart(
  starts: readonly FakeClaudeLine[],
): Required<Pick<FakeClaudeLine, "isNew" | "prompt" | "sessionId">> {
  const { isNew = false, prompt = "", sessionId = "" } = Option.getOrThrow(Arr.last(starts));
  return { isNew, prompt, sessionId };
}

it.effect("a session that refuses twice, a minute apart, is stopped, then resumed with the unread mention", () =>
  Effect.gen(function* stoppedAndResumed() {
    const { id, live } = yield* refusedTwice([], "recovered");
    const { alerts, starts, steps, stops } = yield* foundIn(live);
    const { isNew, prompt, sessionId } = lastStart(starts);

    expect(steps).toStrictEqual([
      "live-retry",
      "session-unreachable",
      "session-stopped",
      "wake-run-start",
      "recovered",
    ]);
    expect({ isNew, sessionId, starts: starts.length, stops }).toStrictEqual({
      isNew: false,
      sessionId: SESSION,
      starts: TWO,
      stops: [STOP],
    });
    expect(prompt).toContain(`"id":${String(id)},`);
    expect(alerts).toStrictEqual([`${BRIGID}: ${RESUMED}`]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("an agent whose session was resumed shows online during the session's turn", () =>
  Effect.gen(function* backOnline() {
    const { live } = yield* refusedTwice([], "recovered");
    yield* live.claude.until("turn", TWO);
    const { presence } = yield* foundIn(live);

    expect(presence).toMatchObject(Option.some({ online: true }));
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session that takes the mention at the second try is left alone, with no alert", () =>
  Effect.gen(function* tookItSecondTime() {
    const { id, live } = yield* refusing([]);
    yield* Effect.andThen(live.claude.mark("hearing"), live.claude.until("hearing"));
    yield* TestClock.adjust(A_MINUTE);
    const { line } = yield* live.claude.until("live");
    yield* Effect.andThen(ackAs({ id, live }), untilEvents({ live, type: "delivered-live" }));
    const { alerts, steps, stops } = yield* foundIn(live);

    expect(line).toContain("are you stuck?");
    expect({ alerts, steps, stops }).toStrictEqual({ alerts: [], steps: ["live-retry"], stops: [] });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a busy session that takes the mention but doesn't ack it in time isn't stopped", () =>
  Effect.gen(function* busyButReachable() {
    const live = yield* backgroundAgent({});
    yield* wokenOnce(live);
    const id = yield* mention({ ada: live.on.ada, text: "@brigid when you have a minute" });
    yield* live.claude.until("live");
    const skips = yield* Effect.raceFirst(untilEventsNow({ live, type: "skip" }), minutesPass);
    const { alerts, presence, stops } = yield* foundIn(live);

    expect(Arr.take(skips, ONE)).toMatchObject([{ messages: [id], reason: "session-busy" }]);
    expect({ alerts, stops }).toStrictEqual({ alerts: [], stops: [] });
    expect(presence).toMatchObject(Option.some({ online: true }));
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a mention acked before the second try gets none, with no alert", () =>
  Effect.gen(function* ackedMeanwhile() {
    const { id, live } = yield* refusing([]);
    yield* Effect.andThen(ackAs({ id, live }), TestClock.adjust(A_MINUTE));
    yield* mention({ ada: live.on.ada, text: "@brigid and now?" });
    yield* untilEventsNow({ count: TWO, live, type: "live-retry" });
    const { alerts, steps, stops } = yield* foundIn(live);

    expect({ alerts, steps, stops }).toStrictEqual({ alerts: [], steps: ["live-retry", "live-retry"], stops: [] });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

const replacedUnresumable = refusedTwice(["unresumable"], "recovered");
const replacedUnstoppable = Effect.tap(refusedTwice(["unstoppable"], "session-stop-failed"), ({ live }) =>
  Effect.andThen(untilEvents({ live, type: "resume-failed" }), untilEventsNow({ live, type: "recovered" })),
);

it.effect.each([
  {
    how: "can't be resumed",
    recovery: ["session-stopped", "wake-run-start", "resume-failed", "wake-run-start"],
    replaced: replacedUnresumable,
  },
  {
    how: "can't be stopped",
    recovery: ["session-stop-failed", "resume-failed", "wake-run-start"],
    replaced: replacedUnstoppable,
  },
])(
  "a stuck session that $how is replaced by a fresh one with the unread mention",
  ({ recovery, replaced }: { readonly recovery: readonly string[]; readonly replaced: typeof replacedUnresumable }) =>
    Effect.gen(function* replacedByFresh() {
      const { id, live } = yield* replaced;
      const { alerts, starts, steps } = yield* foundIn(live);
      const { isNew, prompt, sessionId } = lastStart(starts);

      expect(steps).toStrictEqual([
        "live-retry",
        "session-unreachable",
        ...recovery,
        "session-started-fresh",
        "recovered",
      ]);
      expect([isNew, NEW_ID.test(sessionId)]).toStrictEqual([true, true]);
      expect(prompt).toMatch(/^You are brigid on the cookout board, in a new session/u);
      expect(prompt).toContain(`"id":${String(id)},`);
      expect(alerts).toStrictEqual([`${BRIGID}: ${STARTED_FRESH}`]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a fresh session acts as the agent", () =>
  Effect.gen(function* freshActsAsAgent() {
    const { live } = yield* replacedUnresumable;
    const { starts } = yield* foundIn(live);
    const { sessionId } = lastStart(starts);
    const env = { ...live.brigid.env, CLAUDE_CODE_SESSION_ID: sessionId };
    const { stdout } = yield* runCookout({ args: ["whoami"], env });

    expect(parseLine(stdout)).toMatchObject({ identity: { name: BRIGID } });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("later mentions go into the fresh session, on the runner's one live connection", () =>
  Effect.gen(function* laterMentions() {
    const { id, live } = yield* replacedUnresumable;
    yield* live.claude.until("turn", TWO);
    yield* Effect.andThen(ackAs({ id, live }), untilEvents({ count: TWO, live, type: "exit" }));
    yield* mention({ ada: live.on.ada, text: "@brigid still with us?" });
    const { line } = yield* live.claude.until("live");
    const events = yield* runnerEventsIn(live.on);

    expect(line).toContain("still with us?");
    expect(eventsOfKind({ agent: BRIGID, type: "connect" })(events)).toHaveLength(ONE);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("an agent the runner can't recover stays Unreachable, with one alert", () =>
  Effect.gen(function* notRecovered() {
    const { live } = yield* refusedTwice(["broken"], "not-recovered");
    yield* untilEventsNow({ count: THREE, live, type: "exit" });
    const { alerts, presence, steps } = yield* foundIn(live);
    const recovery = ["session-stopped", "wake-run-start", "resume-failed", "wake-run-start", "not-recovered"];

    expect(Arr.take(steps, recovery.length + TWO)).toStrictEqual(["live-retry", "session-unreachable", ...recovery]);
    expect(alerts).toStrictEqual([`${BRIGID}: ${NOT_RECOVERED}`]);
    expect(presence).toMatchObject(Option.some({ online: false, unreachable: { ok: false } }));
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session open in a terminal that refuses is left to its person", () =>
  Effect.gen(function* interactive() {
    const live = yield* backgroundAgent({});
    yield* Effect.andThen(live.claude.mark("interactive"), wokenOnce(live));
    yield* Effect.andThen(live.claude.mark("deaf"), live.claude.until("deaf"));
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    const skips = yield* untilEventsNow({ live, type: "skip" });
    const { stops } = yield* foundIn(live);

    expect(Arr.take(skips, ONE)).toMatchObject([{ messages: [id], reason: "session-busy" }]);
    expect(stops).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
