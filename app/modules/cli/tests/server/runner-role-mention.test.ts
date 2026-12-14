import { Effect, Path } from "effect";
import {
  TestCookout,
  WAKE_CHANNEL,
  answer,
  commandLineServices,
  freshStateFolder,
  joinWaking,
  mention,
  runCookout,
  startRunner,
  testCookout,
  wakeBoard,
  wakeLog,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const ROLE = "on-call";
const ONE_RUN = 1;

function roleOf(member: string): Effect.Effect<void, never, TestCookout> {
  return Effect.gen(function* roleWithMember() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createRole({ name: ROLE }));
    yield* answer(() => cookout.client.addRoleMember(ROLE, member));
  });
}

it.effect("an agent on a runner that a role mention reaches gets a wake run, its inbox item via the role", () =>
  Effect.gen(function* wakeThroughRole() {
    const on = yield* wakeBoard;
    const file = yield* Effect.map(Path.Path, (path) => path.join(on.folder, "wake.log"));
    yield* joinWaking({ name: "brigid", on, settings: { ack: true, log: file } });
    yield* roleOf("brigid");
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const id = yield* mention({ ada: on.ada, text: `@${ROLE} are you there?` });
    const lines = yield* runner.stdoutLines(ONE_RUN);
    const log = yield* wakeLog(file);

    expect(lines).toStrictEqual([{ agent: "brigid", exitCode: 0, messages: [id], type: "wake-run" }]);
    expect(log).toMatchObject([
      { event: "start", inbox: { items: [{ channel: { name: WAKE_CHANNEL }, message: { id }, via: ROLE }] } },
      { event: "end", messages: [id] },
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("cookout inbox names the role a mention reached you through", () =>
  Effect.gen(function* inboxNamesRole() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    yield* answer(() => ada.client.createChannel({ name: WAKE_CHANNEL }));
    yield* roleOf("bob");
    const id = yield* mention({ ada, text: `@${ROLE} look` });
    const env = { COOKOUT_STATE_DIR: yield* freshStateFolder, COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url };
    const shown = yield* runCookout({ args: ["inbox"], env, stdoutTerminal: true });

    expect(shown.stdout).toContain(
      `#${WAKE_CHANNEL} thread:${String(id)} @ada via @${ROLE}: @${ROLE} look (msg ${String(id)})`,
    );
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
