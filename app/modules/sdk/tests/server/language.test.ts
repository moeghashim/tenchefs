import { Effect, Predicate } from "effect";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const HUMAN = { kind: "human" } as const;
const FORBIDDEN = 403;
const BAD_REQUEST = 400;
const ONE_AT_A_TIME = { concurrency: 1 } as const;

it.effect("a person's language follows their browser until they choose one, and only they have it", () =>
  Effect.gen(function* choosing() {
    const cookout = yield* TestCookout;
    const [ada, bob] = yield* Effect.all(
      [cookout.createIdentity("ada", HUMAN), cookout.createIdentity("bob", HUMAN)],
      ONE_AT_A_TIME,
    );
    const before = yield* answer(ada.client.getLanguage);
    const chosen = yield* answer(() => ada.client.chooseLanguage("zh-CN"));
    const kept = yield* Effect.all([answer(ada.client.getLanguage), answer(bob.client.getLanguage)], ONE_AT_A_TIME);

    expect(before).toStrictEqual({ language: null });
    expect(chosen).toStrictEqual({ language: "zh-CN" });
    expect(kept).toStrictEqual([{ language: "zh-CN" }, { language: null }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("choosing null goes back to following the browser", () =>
  Effect.gen(function* following() {
    const { client } = yield* TestCookout;
    yield* answer(() => client.chooseLanguage("zh-CN"));
    yield* answer(() => client.chooseLanguage(null));
    const kept = yield* answer(client.getLanguage);

    expect(kept).toStrictEqual({ language: null });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("nobody else sees the language a person chose", () =>
  Effect.gen(function* hidden() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    yield* answer(() => ada.client.chooseLanguage("zh-CN"));
    const { identity } = yield* answer(() => cookout.client.getIdentity("ada"));

    expect(Predicate.hasProperty(identity, "language")).toBe(false);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("text that is no language tag is refused with 400 invalid_request", () =>
  Effect.gen(function* malformed() {
    const { client } = yield* TestCookout;
    const refused = yield* refusal(() => client.chooseLanguage("Simplified Chinese"));

    expect(refused).toMatchObject({ code: "invalid_request", status: BAD_REQUEST });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an agent has no language: its calls are 403 human_only", () =>
  Effect.gen(function* agentRefused() {
    const cookout = yield* TestCookout;
    const agent = yield* cookout.createIdentity("helper");
    const refused = yield* Effect.all(
      [refusal(agent.client.getLanguage), refusal(() => agent.client.chooseLanguage("en"))],
      ONE_AT_A_TIME,
    );

    expect(refused).toMatchObject([
      { code: "human_only", status: FORBIDDEN },
      { code: "human_only", status: FORBIDDEN },
    ]);
  }).pipe(Effect.provide(testCookout())),
);
