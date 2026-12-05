import { Effect, pipe } from "effect";
import { TestCookout, answer, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const FAILED = 1;

const steps: readonly (readonly string[])[] = [
  ["channel", "update", "grill", "--description", "Burgers on Friday"],
  ["channel", "update", "grill", "--clear-description"],
  ["channel", "update", "grill"],
  ["channel", "update", "grill", "--description", "Both", "--clear-description"],
];

it.effect(
  "cookout channel update sets a description with --description, clears it with --clear-description, and needs exactly one",
  () =>
    Effect.gen(function* updateChannel() {
      const cookout = yield* TestCookout;
      const bob = yield* cookout.createIdentity("bob", { kind: "human" });
      yield* answer(() => bob.client.createChannel({ description: "Old news", name: "grill" }));
      const env = { COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url };
      const [set, cleared, neither, both] = yield* pipe(
        steps,
        Effect.forEach((args) => runCookout({ args, env }), ONE_AT_A_TIME),
      );

      expect([set, cleared, neither, both]).toMatchObject([
        { exitCode: 0, stdoutJson: { channel: { description: "Burgers on Friday", name: "grill" } } },
        { exitCode: 0, stdoutJson: { channel: { name: "grill" } } },
        { exitCode: FAILED, stderrJson: { error: { code: "usage" } }, stdout: "" },
        { exitCode: FAILED, stderrJson: { error: { code: "usage" } }, stdout: "" },
      ]);
      expect(cleared).not.toHaveProperty("stdoutJson.channel.description");
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
