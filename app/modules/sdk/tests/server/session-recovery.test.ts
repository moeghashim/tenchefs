import { Array as Arr, Effect, Option, Struct } from "effect";
import type { Presence, RecoveryStep } from "../../../presence/index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { isOfflineAlert } from "../../../inbox/index.ts";

const FAILED = "wake run failed";
const NOT_RECOVERED = "not recovered";
const IN_ORDER = { concurrency: 1 } as const;

interface Recovered {
  readonly step: RecoveryStep;
}

const runnerOfAda = Effect.gen(function* brigidHeldByRunner() {
  const cookout = yield* TestCookout;
  const ada = yield* cookout.createIdentity("ada", { kind: "human" });
  const agent = yield* cookout.createIdentity("brigid", { owner: "ada" });
  yield* Effect.acquireRelease(
    answer(() => agent.client.watch({ runner: true })),
    (events) => answer(() => events.close()),
  );
  const alerts = Effect.map(
    answer(() => ada.client.inbox()),
    (inbox) =>
      Arr.map(
        Arr.filter(inbox.alerts, isOfflineAlert),
        ({ agent: named, backOnlineAt, offlineReason, recovery = "none" }) => ({
          back: typeof backOnlineAt === "string",
          named,
          offlineReason,
          recovery,
        }),
      ),
  );
  const brigidNow = Effect.map(
    answer(() => ada.client.presence()),
    ({ presence }) => Arr.findFirst(presence, ({ identity }) => identity === "brigid"),
  );
  function reporting(steps: readonly RecoveryStep[]): Effect.Effect<Option.Option<Presence>> {
    const reported = Effect.forEach(steps, (step) => answer(() => agent.client.reportRecovery({ step })), IN_ORDER);
    return Effect.andThen(reported, brigidNow);
  }
  return { agent, alerts, reporting };
});

it.effect("an agent whose session refuses live delivery shows Unreachable, with no alert until its runner acts", () =>
  Effect.gen(function* foundUnreachable() {
    const { alerts, reporting } = yield* runnerOfAda;
    const presence = yield* reporting(["unreachable"]);
    const raised = yield* alerts;

    expect(presence).toMatchObject(
      Option.some({ online: false, unreachable: { error: "session refused live delivery", ok: false } }),
    );
    expect(raised).toStrictEqual([]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect.each<Recovered>([{ step: "resumed" }, { step: "started fresh" }])(
  "a session $step by the runner is back online, with one alert saying so",
  ({ step }) =>
    Effect.gen(function* recovered() {
      const { agent, alerts, reporting } = yield* runnerOfAda;
      yield* reporting(["unreachable"]);
      yield* answer(() => agent.client.startWakeRun());
      const presence = yield* reporting([step]);
      const raised = yield* alerts;

      expect(presence).toMatchObject(Option.some({ online: true }));
      expect(raised).toStrictEqual([{ back: true, named: "brigid", offlineReason: FAILED, recovery: step }]);
    }).pipe(Effect.provide(testCookout())),
);

it.effect("a session the runner can't recover raises one alert however often it fails", () =>
  Effect.gen(function* oneAlertPerStreak() {
    const { agent, alerts, reporting } = yield* runnerOfAda;
    const failing = yield* reporting(["unreachable", "not recovered"]);
    yield* answer(() => agent.client.failWakeRun({ exitCode: 1 }));
    yield* reporting(["unreachable", "not recovered"]);
    const streak = yield* alerts;

    expect(failing).toMatchObject(Option.some({ online: false }));
    expect(streak).toStrictEqual([{ back: false, named: "brigid", offlineReason: FAILED, recovery: NOT_RECOVERED }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a delivery that works ends the streak, and the next one raises its own alert", () =>
  Effect.gen(function* deliveryEndsStreak() {
    const { alerts, reporting } = yield* runnerOfAda;
    const back = yield* reporting(["unreachable", "not recovered", "delivered"]);
    const cleared = yield* alerts;
    yield* reporting(["unreachable", "not recovered"]);
    const again = yield* alerts;

    expect(back).toMatchObject(Option.some({ online: true }));
    expect(cleared).toStrictEqual([{ back: true, named: "brigid", offlineReason: FAILED, recovery: NOT_RECOVERED }]);
    expect(again).toStrictEqual([
      ...cleared,
      { back: false, named: "brigid", offlineReason: FAILED, recovery: NOT_RECOVERED },
    ]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a failed wake run raises the streak's alert when the runner never said what it did", () =>
  Effect.gen(function* failedInstead() {
    const { agent, alerts, reporting } = yield* runnerOfAda;
    yield* reporting(["unreachable"]);
    yield* answer(() => agent.client.failWakeRun({ exitCode: 1 }));
    const raised = yield* alerts;

    expect(raised).toStrictEqual([{ back: false, named: "brigid", offlineReason: FAILED, recovery: "none" }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a step reported during a wake run answers that the run is in progress", () =>
  Effect.gen(function* duringRun() {
    const { agent } = yield* runnerOfAda;
    yield* answer(() => agent.client.startWakeRun());
    const during = yield* answer(() => agent.client.reportRecovery({ step: "resumed" }));
    yield* answer(() => agent.client.endWakeRun());
    const after = yield* answer(() => agent.client.reportRecovery({ step: "delivered" }));

    expect([during, after]).toStrictEqual([{ wakeRun: true }, { wakeRun: false }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("every step is refused without a runner", () =>
  Effect.gen(function* noRunner() {
    const cookout = yield* TestCookout;
    const agent = yield* cookout.createIdentity("brigid");
    const steps: readonly RecoveryStep[] = ["unreachable", "resumed", "delivered"];
    const refused = yield* Effect.forEach(
      steps,
      (step) => refusal(() => agent.client.reportRecovery({ step })),
      IN_ORDER,
    );

    expect(Arr.map(refused, Struct.get("code"))).toStrictEqual(["not_found", "not_found", "not_found"]);
  }).pipe(Effect.provide(testCookout())),
);
