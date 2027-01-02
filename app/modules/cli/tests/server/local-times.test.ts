import {
  TestCookout,
  answer,
  commandLineServices,
  runCookout,
  serverAnsweringPaths,
  testCookout,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

const UTC_TEXT = "2026-01-01T00:00:00.000Z";
const LOCAL_TIME: unknown = expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/u);

it.effect("a time someone wrote in a message, a title or its data prints as they wrote it", () =>
  Effect.gen(function* writtenTimes() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "written" }));
    const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
    const data = `{"startsAt":"${UTC_TEXT}"}`;
    const args = ["message", "post", "written", UTC_TEXT, "--title", UTC_TEXT, "--data", data];
    const posted = yield* runCookout({ args, env });

    expect(posted.stdoutJson).toMatchObject({
      message: { createdAt: LOCAL_TIME, data: { startsAt: UTC_TEXT }, text: UTC_TEXT, title: UTC_TEXT },
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a Scheduled message's next runs, a list of times, print as local times", () =>
  Effect.gen(function* listedTimes() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "planned" }));
    const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
    const args = ["schedule", "create", "planned", "standup", "--at", "2026-01-01T12:00Z"];
    const created = yield* runCookout({ args, env });

    expect(created.stdoutJson).toMatchObject({ scheduledMessage: { at: LOCAL_TIME, nextRuns: [LOCAL_TIME] } });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a time inside the board's refusal prints as a local time, as JSON and in a terminal", () =>
  Effect.gen(function* refusalTimes() {
    const error = { code: "agent_session_live", message: `Its token expires at ${UTC_TEXT} if unused.` };
    const url = yield* serverAnsweringPaths({ "/v1/channels": { body: { error }, status: 409 } });
    const env = { COOKOUT_TOKEN: "cookout_any", COOKOUT_URL: url };
    const piped = yield* runCookout({ args: ["channel", "list"], env });
    const onTerminal = yield* runCookout({ args: ["channel", "list"], env, stderrTerminal: true });
    const sentence = String.raw`Its token expires at \d{4}-\d{2}-\d{2} \d{2}:\d{2} [+-]\d{2}:\d{2} if unused\.`;
    const shown: unknown = expect.stringMatching(new RegExp(`^${sentence}$`, "u"));

    expect(piped.stderrJson).toMatchObject({ error: { message: shown } });
    expect(onTerminal.stderr).toMatch(new RegExp(`^Error: ${sentence} \\(agent_session_live\\)$`, "u"));
  }).pipe(Effect.scoped, Effect.provide(commandLineServices)),
);
