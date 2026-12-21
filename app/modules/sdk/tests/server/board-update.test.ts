import { Array as Arr, Effect } from "effect";
import type { CookoutClient, UpdateAlert } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";
import { testClient } from "../../../testing/index.ts";

const ADMIN = { admin: true, kind: "human" } as const;
const HUMAN = { kind: "human" } as const;
const SETTLE = "30 millis";
const A_DAY = "1 day";
const RUNNING = "0.23.5";
const NEWER = "0.24.0";
const NONE = 0;

const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep(SETTLE));

const aDayPasses: Effect.Effect<void> = Effect.andThen(Effect.andThen(settled, TestClock.adjust(A_DAY)), settled);

const installed = testCookout({ boardInstalled: true, runningVersion: RUNNING });

function isUpdate(alert: object): alert is UpdateAlert {
  return "update" in alert;
}

function updateAlerts(client: CookoutClient): Effect.Effect<readonly UpdateAlert[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ alerts }) => Arr.filter(alerts, isUpdate),
  );
}

const newerPublished = Effect.gen(function* publishNewer() {
  const cookout = yield* TestCookout;
  yield* cookout.registry.publish("latest", NEWER);
  yield* aDayPasses;
});

it.effect("on a board installed with cookout board install, an update alert says it updates in place", () =>
  Effect.gen(function* inPlace() {
    const cookout = yield* TestCookout;
    yield* newerPublished;
    const alerts = yield* updateAlerts(cookout.client);

    expect(Arr.map(alerts, ({ update }) => update.inPlace)).toStrictEqual([true]);
  }).pipe(Effect.provide(installed)),
);

it.effect(
  "an admin's Update press starts the updater on the track's newest version and answers before it restarts",
  () =>
    Effect.gen(function* adminPresses() {
      const cookout = yield* TestCookout;
      yield* newerPublished;
      const started = yield* answer(() => cookout.client.updateBoard());
      const updates = yield* cookout.registry.updatesStarted;

      expect({ started, updates }).toStrictEqual({ started: { running: RUNNING, version: NEWER }, updates: [NEWER] });
    }).pipe(Effect.provide(installed)),
);

it.effect("a non-admin's Update press is refused and starts nothing", () =>
  Effect.gen(function* nonAdminPresses() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", HUMAN);
    yield* newerPublished;
    const refused = yield* refusal(() => bob.client.updateBoard());
    const updates = yield* cookout.registry.updatesStarted;

    expect({ refused, updates }).toMatchObject({ refused: { code: "admin_only", status: 403 }, updates: [] });
  }).pipe(Effect.provide(installed)),
);

it.effect("on a board not installed with cookout board install, an Update press is refused and starts nothing", () =>
  Effect.gen(function* notInstalled() {
    const cookout = yield* TestCookout;
    yield* newerPublished;
    const alerts = yield* updateAlerts(cookout.client);
    const refused = yield* refusal(() => cookout.client.updateBoard());
    const updates = yield* cookout.registry.updatesStarted;

    expect({ inPlace: Arr.map(alerts, ({ update }) => update.inPlace), refused, updates }).toMatchObject({
      inPlace: [false],
      refused: { code: "board_not_installed", status: 409 },
      updates: [],
    });
  }).pipe(Effect.provide(testCookout({ runningVersion: RUNNING }))),
);

it.effect("an Update press when the track names no newer version is refused and starts nothing", () =>
  Effect.gen(function* upToDate() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.publish("latest", RUNNING);
    const refused = yield* refusal(() => cookout.client.updateBoard());
    const updates = yield* cookout.registry.updatesStarted;

    expect({ refused, updates }).toMatchObject({ refused: { code: "up_to_date", status: 409 }, updates: [] });
  }).pipe(Effect.provide(installed)),
);

it.effect("a healthy update keeps the new version and clears the update alert as the board restarts on it", () =>
  Effect.gen(function* healthyUpdate() {
    const cookout = yield* TestCookout;
    const grace = yield* cookout.createIdentity("grace", ADMIN);
    yield* newerPublished;
    const before = yield* updateAlerts(cookout.client);
    const { url } = yield* Effect.andThen(cookout.registry.install(NEWER), cookout.restartServer);
    const client = testClient({ env: {}, token: cookout.adminSession, url });
    const health = yield* Effect.andThen(aDayPasses, answer(client.health));
    const after = yield* updateAlerts(client);
    const others = yield* updateAlerts(testClient({ env: {}, token: grace.token, url }));

    expect({
      after,
      before: Arr.map(before, ({ update }) => update.version),
      others,
      version: health.version,
    }).toStrictEqual({ after: [], before: [NEWER], others: [], version: NEWER });
  }).pipe(Effect.provide(installed)),
);

it.effect("a failed update becomes each admin's update alert naming the version that failed and how", () =>
  Effect.gen(function* failedUpdate() {
    const cookout = yield* TestCookout;
    yield* newerPublished;
    yield* cookout.registry.leaveFailure({ failed: "rolled back", version: NEWER });
    const client = yield* cookout.restart;
    yield* aDayPasses;
    const alerts = yield* updateAlerts(client);
    const updates = yield* cookout.registry.updatesStarted;

    expect({
      alerts: Arr.map(alerts, ({ read, update }) => ({ failed: update.failed, read, running: update.running })),
      updates: updates.length,
      version: Arr.map(alerts, ({ update }) => update.version),
    }).toStrictEqual({
      alerts: [{ failed: "rolled back", read: false, running: RUNNING }],
      updates: NONE,
      version: [NEWER],
    });
  }).pipe(Effect.provide(installed)),
);

it.effect("an Update press when the npm registry can't be read is refused and starts nothing", () =>
  Effect.gen(function* registryDown() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.fail;
    const refused = yield* refusal(() => cookout.client.updateBoard());
    const updates = yield* cookout.registry.updatesStarted;

    expect({ refused, updates }).toMatchObject({ refused: { code: "update_not_started", status: 503 }, updates: [] });
  }).pipe(Effect.provide(installed)),
);
