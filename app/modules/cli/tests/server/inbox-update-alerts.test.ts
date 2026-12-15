import {
  TestCookout,
  commandLineServices,
  freshStateFolder,
  runCookout,
  testCookout,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { TestClock } from "effect/testing";

const SETTLE = "30 millis";
const A_DAY = "1 day";

const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep(SETTLE));

it.effect("in a terminal, cookout inbox prints an admin's update alert with the command that updates", () =>
  Effect.gen(function* inboxUpdateLine() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.publish("latest", "0.24.0");
    yield* settled;
    yield* TestClock.adjust(A_DAY);
    yield* settled;
    const folder = yield* freshStateFolder;
    const env = { COOKOUT_STATE_DIR: folder, COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
    const shown = yield* runCookout({ args: ["inbox"], env, stdoutTerminal: true });

    expect(shown.stdout).toMatch(
      /^cookout 0\.24\.0 is available \(you run 0\.23\.5\): npm i -g @ai-hero\/cookout@0\.24\.0 \(alert \d+\)$/u,
    );
  }).pipe(Effect.provide([testCookout({ runningVersion: "0.23.5" }), commandLineServices])),
);
