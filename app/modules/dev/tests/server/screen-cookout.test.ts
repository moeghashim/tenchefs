import { Array as Arr, Effect } from "effect";
import { answer, loginLinkSession } from "../../../testing/server.ts";
import { createTestAgent, moveClockForward, testClient } from "../../../testing/index.ts";
import { expect, it } from "@effect/vitest";
import type { CookoutClient } from "../../../sdk/index.ts";
import { startScreenCookout } from "../../../../../scripts/lib/screen-cookout.ts";

const QUIET_DAYS = 30;
const ONE_DAY = 1;
const NONE = 0;
const UNREACHABLE = "http://127.0.0.1:9/rollback";

const screenCookout = Effect.acquireRelease(
  Effect.promise(() => startScreenCookout()),
  (server) => Effect.promise(() => server.stop()),
);

interface Board {
  readonly admin: CookoutClient;
  readonly url: string;
}

function callingAnUnreachableHandler({ admin, url }: Board): Effect.Effect<CookoutClient> {
  return Effect.gen(function* callRollback() {
    const { loginLink } = yield* answer(() => admin.createIdentity({ kind: "human", name: "ada" }));
    const token = yield* loginLinkSession({ link: loginLink.link, url });
    const ada = testClient({ env: {}, token, url });
    yield* answer(() => createTestAgent({ by: admin, keyBy: ada, name: "scout", owner: "ada" }));
    yield* answer(() => createTestAgent({ by: admin, keyBy: ada, name: "rollback", owner: "ada" }));
    yield* answer(() => admin.createChannel({ name: "deploys" }));
    yield* answer(() => admin.addCommand({ description: "Roll back", name: "rollback", schema: {}, url: UNREACHABLE }));
    yield* answer(() => ada.callCommand("rollback", { channel: "deploys", data: {} }));
    return ada;
  });
}

function offerTexts(client: CookoutClient): Effect.Effect<readonly string[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ deactivationOffers }) => Arr.map(deactivationOffers, ({ text }) => text),
  );
}

it.effect(
  "a failing webhook call doesn't put off the offer about its handler's owner as the screenshots' clock moves",
  () =>
    Effect.gen(function* clockMovesDayByDay() {
      const { adminSession, clockUrl, url } = yield* screenCookout;
      const admin = testClient({ env: {}, token: adminSession, url });
      const ada = yield* callingAnUnreachableHandler({ admin, url });
      const oneDay = Effect.promise(() => moveClockForward({ clockUrl, days: ONE_DAY }));
      yield* Effect.replicateEffect(oneDay, QUIET_DAYS, { concurrency: 1, discard: true });
      yield* Effect.repeat(offerTexts(ada), { until: (texts) => texts.length > NONE });
      const offered = yield* offerTexts(admin);

      expect(offered).toStrictEqual(["@ada has had no activity for 30 days. Deactivate them?"]);
    }),
);
