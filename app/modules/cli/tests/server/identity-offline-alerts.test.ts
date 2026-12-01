import { TestCookout, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const succeeded = { exitCode: 0, stderr: "" };
const verbs: readonly (readonly string[])[] = [
  ["identity", "offline-alerts", "laptop", "--off"],
  ["identity", "offline-alerts", "laptop"],
];

it.effect("cookout identity offline-alerts --off turns the owner's agent's offline alerts off, and without it on", () =>
  Effect.gen(function* offlineAlertsVerbs() {
    const cookout = yield* TestCookout;
    const matt = yield* cookout.createIdentity("matt", { kind: "human" });
    yield* cookout.createIdentity("laptop", { owner: "matt" });
    const env = { COOKOUT_TOKEN: matt.token, COOKOUT_URL: cookout.url };
    const results = yield* Effect.forEach(verbs, (args) => runCookout({ args, env }), ONE_AT_A_TIME);

    const [off, on] = results;

    expect(off).toMatchObject({ ...succeeded, stdoutJson: { identity: { name: "laptop", offlineAlerts: false } } });
    expect(on).toMatchObject({ ...succeeded, stdoutJson: { identity: { kind: "agent", name: "laptop" } } });
    expect(on).not.toHaveProperty("stdoutJson.identity.offlineAlerts");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
