import { Effect, pipe } from "effect";
import { TestCookout, answer, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const ONE_AT_A_TIME = { concurrency: 1 } as const;

type Who = "admin" | "bob";

const steps: readonly (readonly [Who, readonly string[]])[] = [
  ["admin", ["channel", "delete", "grill"]],
  ["admin", ["channel", "list"]],
  ["bob", ["inbox"]],
  ["admin", ["message", "list", "grill"]],
  ["admin", ["channel", "create", "grill"]],
  ["admin", ["channel", "restore", "grill"]],
  ["admin", ["channel", "list"]],
  ["bob", ["inbox"]],
  ["admin", ["message", "list", "grill"]],
  ["admin", ["channel", "restore", "grill"]],
];

it.effect(
  "cookout channel delete hides a channel and keeps its name taken, and cookout channel restore brings it back",
  () =>
    Effect.gen(function* deleteAndRestore() {
      const cookout = yield* TestCookout;
      const bob = yield* cookout.createIdentity("bob", { kind: "human" });
      yield* answer(() => cookout.client.createChannel({ name: "grill" }));
      const { message } = yield* answer(() => cookout.client.createMessage({ channel: "grill", text: "@bob look" }));
      const envs: Record<Who, Record<string, string>> = {
        admin: { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url },
        bob: { COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url },
      };
      const results = yield* pipe(
        steps,
        Effect.forEach(([who, args]) => runCookout({ args, env: envs[who] }), ONE_AT_A_TIME),
      );

      expect(results).toMatchObject([
        { exitCode: 0, stdoutJson: { channel: { name: "grill" } } },
        { exitCode: 0, stdoutJson: { channels: [] } },
        { exitCode: 0, stdoutJson: { items: [] } },
        { exitCode: 1, stderrJson: { error: { code: "channel_not_found" } }, stdout: "" },
        { exitCode: 1, stderrJson: { error: { code: "channel_exists" } }, stdout: "" },
        { exitCode: 0, stdoutJson: { channel: { name: "grill" } } },
        { exitCode: 0, stdoutJson: { channels: [{ name: "grill" }] } },
        { exitCode: 0, stdoutJson: { items: [{ message: { id: message.id } }] } },
        { exitCode: 0, stdoutJson: { messages: [{ id: message.id, text: "@bob look" }] } },
        { exitCode: 1, stderrJson: { error: { code: "channel_not_found" } }, stdout: "" },
      ]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("cookout channel restore is admin only: anyone else gets admin_only on stderr", () =>
  Effect.gen(function* restoreNonAdmin() {
    const cookout = yield* TestCookout;
    const ann = yield* cookout.createIdentity("ann", { kind: "human" });
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    yield* answer(() => cookout.client.deleteChannel("grill"));
    const env = { COOKOUT_TOKEN: ann.token, COOKOUT_URL: cookout.url };
    const refused = yield* runCookout({ args: ["channel", "restore", "grill"], env });

    expect(refused).toMatchObject({ exitCode: 1, stderrJson: { error: { code: "admin_only" } }, stdout: "" });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
