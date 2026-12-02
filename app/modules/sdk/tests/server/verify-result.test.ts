import { Array as Arr, Effect } from "effect";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { postVerifyResult } from "../../../../../scripts/lib/verify-result.ts";

const HUMAN = { kind: "human" } as const;
const NO_MESSAGES = 0;

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

it.effect("ci posts one verify result message to the building block channel as the ci identity (BRD-14)", () =>
  Effect.gen(function* postsOneMessage() {
    const cookout = yield* TestCookout;
    const owner = yield* cookout.createIdentity("moe", HUMAN);
    yield* cookout.createIdentity("ci", { owner: "moe" });
    const ciKey = yield* answer(() => owner.client.createAgentKey("ci", { name: "verify-ci" }));
    yield* answer(() => owner.client.createChannel({ name: "petra" }));
    yield* answer(() => owner.client.createChannel({ name: "machu" }));

    const posted = yield* Effect.promise(() =>
      postVerifyResult({
        env: { COOKOUT_TOKEN: ciKey.token, COOKOUT_URL: cookout.url },
        result: {
          channel: "petra",
          commit: "abcdef1234567890",
          runUrl: "https://github.com/moeghashim/tensquads-platform/actions/runs/42",
          status: "pass",
          summary: "make verify passed",
        },
      }),
    );

    const petraMessages = yield* answer(() => owner.client.listMessages("petra"));
    const machuMessages = yield* answer(() => owner.client.listMessages("machu"));

    expect({
      machuCount: machuMessages.messages.length,
      petra: Arr.map(petraMessages.messages, (message) => ({ author: message.author.name, text: message.text })),
      postedAuthor: posted.message.author.name,
    }).toStrictEqual({
      machuCount: NO_MESSAGES,
      petra: [
        {
          author: "ci",
          text: "verify: PASS (abcdef1) — make verify passed — https://github.com/moeghashim/tensquads-platform/actions/runs/42",
        },
      ],
      postedAuthor: "ci",
    });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("ci posts a failing verify result to the building block channel (BRD-14)", () =>
  Effect.gen(function* postsFailure() {
    const cookout = yield* TestCookout;
    const owner = yield* cookout.createIdentity("moe", HUMAN);
    yield* cookout.createIdentity("ci", { owner: "moe" });
    const ciKey = yield* answer(() => owner.client.createAgentKey("ci", { name: "verify-ci" }));
    yield* answer(() => owner.client.createChannel({ name: "panel" }));

    yield* Effect.promise(() =>
      postVerifyResult({
        env: { COOKOUT_TOKEN: ciKey.token, COOKOUT_URL: cookout.url },
        result: {
          channel: "panel",
          status: "fail",
          summary: "tlc check failed",
        },
      }),
    );

    const panelMessages = yield* answer(() => owner.client.listMessages("panel"));

    expect(
      Arr.map(panelMessages.messages, (message) => ({ author: message.author.name, text: message.text })),
    ).toStrictEqual([{ author: "ci", text: "verify: FAIL — tlc check failed" }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("posting a verify result refuses when the ci token or board url is missing from env (BRD-14)", () =>
  Effect.gen(function* refusesMissingEnv() {
    const cookout = yield* TestCookout;
    const owner = yield* cookout.createIdentity("moe", HUMAN);
    yield* answer(() => owner.client.createChannel({ name: "petra" }));

    const noToken = yield* Effect.promise(() =>
      postVerifyResult({
        env: { COOKOUT_URL: cookout.url },
        result: { channel: "petra", status: "pass" },
      })
        .then(() => "posted")
        .catch((error: unknown) => errorMessage(error)),
    );
    const noUrl = yield* Effect.promise(() =>
      postVerifyResult({
        env: { COOKOUT_TOKEN: "test-token" },
        result: { channel: "petra", status: "pass" },
      })
        .then(() => "posted")
        .catch((error: unknown) => errorMessage(error)),
    );
    const petraMessages = yield* answer(() => owner.client.listMessages("petra"));

    expect({ count: petraMessages.messages.length, noToken, noUrl }).toStrictEqual({
      count: NO_MESSAGES,
      noToken: "COOKOUT_TOKEN is required to post a verify result.",
      noUrl: "COOKOUT_URL is required to post a verify result.",
    });
  }).pipe(Effect.provide(testCookout())),
);
