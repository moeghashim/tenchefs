import { TestCookout, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const succeeded = { exitCode: 0, stderr: "" };
const verbs: readonly (readonly string[])[] = [
  ["identity", "no-reply", "github"],
  ["identity", "no-reply", "github", "--remove"],
];

it.effect(
  "cookout identity no-reply makes the owner's agent a no-reply agent, and --remove makes it an agent again",
  () =>
    Effect.gen(function* noReplyVerbs() {
      const cookout = yield* TestCookout;
      const matt = yield* cookout.createIdentity("matt", { kind: "human" });
      yield* cookout.createIdentity("github", { owner: "matt" });
      const env = { COOKOUT_TOKEN: matt.token, COOKOUT_URL: cookout.url };
      const results = yield* Effect.forEach(verbs, (args) => runCookout({ args, env }), ONE_AT_A_TIME);

      const [made, cleared] = results;

      expect(made).toMatchObject({ ...succeeded, stdoutJson: { identity: { name: "github", noReply: true } } });
      expect(cleared).toMatchObject({ ...succeeded, stdoutJson: { identity: { kind: "agent", name: "github" } } });
      expect(cleared).not.toHaveProperty("stdoutJson.identity.noReply");
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a no-reply agent's cookout inbox and cookout watch are refused, saying it only posts", () =>
  Effect.gen(function* noReplyRefused() {
    const cookout = yield* TestCookout;
    yield* cookout.createIdentity("matt", { kind: "human" });
    const github = yield* cookout.createIdentity("github", { owner: "matt" });
    const env = { COOKOUT_TOKEN: github.token, COOKOUT_URL: cookout.url };
    yield* runCookout({
      args: ["identity", "no-reply", "github"],
      env: { ...env, COOKOUT_TOKEN: cookout.adminSession },
    });
    const reads: readonly (readonly string[])[] = [["inbox"], ["watch"]];
    const results = yield* Effect.forEach(reads, (args) => runCookout({ args, env }), ONE_AT_A_TIME);
    const refused = {
      exitCode: 1,
      stderrJson: {
        error: {
          code: "identity_kind",
          message: "github is a no-reply agent: it only posts, so it can't watch, read an inbox or join.",
        },
      },
    };

    expect(results).toMatchObject([refused, refused]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
