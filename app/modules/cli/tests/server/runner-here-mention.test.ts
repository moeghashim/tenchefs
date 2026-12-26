import { Effect, Path } from "effect";
import {
  TestCookout,
  WAKE_CHANNEL,
  answer,
  commandLineServices,
  freshStateFolder,
  joinWaking,
  mention,
  replyInThread,
  runCookout,
  startRunner,
  testCookout,
  wakeBoard,
  wakeLog,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { MessageId } from "../../../messages/index.ts";
import type { WakeBoard } from "../../../testing/server.ts";

const HERE = "@here are you there?";
const ONE_RUN = 1;

interface Followed {
  readonly log: string;
  readonly on: WakeBoard;
  readonly thread: MessageId;
}

const followingAgent: Effect.Effect<Followed, never, Effect.Services<ReturnType<typeof joinWaking>>> = Effect.gen(
  function* agentFollowing() {
    const on = yield* wakeBoard;
    const log = yield* Effect.map(Path.Path, (path) => path.join(on.folder, "wake.log"));
    const { agent } = yield* joinWaking({ name: "brigid", on, settings: { ack: true, log } });
    const thread = yield* mention({ ada: on.ada, text: "Nobody named" });
    yield* answer(() => agent.client.follow(thread));
    return { log, on, thread };
  },
);

it.effect("an agent on a runner that follows a thread gets a wake run when a person replies with @here", () =>
  Effect.gen(function* wakeThroughHere() {
    const { log, on, thread } = yield* followingAgent;
    const runner = yield* startRunner({ COOKOUT_STATE_DIR: on.folder });
    const id = yield* replyInThread({ ada: on.ada, replyTo: thread, text: HERE });
    const lines = yield* runner.stdoutLines(ONE_RUN);
    const logged = yield* wakeLog(log);

    expect(lines).toStrictEqual([{ agent: "brigid", exitCode: 0, messages: [id], type: "wake-run" }]);
    expect(logged).toMatchObject([
      { event: "start", inbox: { items: [{ message: { id }, via: "here" }] } },
      { event: "end", messages: [id] },
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("cookout inbox says a mention reached you via @here", () =>
  Effect.gen(function* inboxNamesHere() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", { kind: "human" });
    const bob = yield* cookout.createIdentity("bob", { kind: "human" });
    yield* answer(() => ada.client.createChannel({ name: WAKE_CHANNEL }));
    const thread = yield* mention({ ada, text: "Nobody named" });
    yield* answer(() => bob.client.follow(thread));
    const id = yield* replyInThread({ ada, replyTo: thread, text: HERE });
    const env = { COOKOUT_STATE_DIR: yield* freshStateFolder, COOKOUT_TOKEN: bob.token, COOKOUT_URL: cookout.url };
    const shown = yield* runCookout({ args: ["inbox"], env, stdoutTerminal: true });

    expect(shown.stdout).toContain(
      `#${WAKE_CHANNEL} thread:${String(thread)} @ada via @here: ${HERE} (msg ${String(id)})`,
    );
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
