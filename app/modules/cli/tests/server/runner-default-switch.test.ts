import type { BoardAgent, CommandLineNeeds, StartedRunner, TestCookout, WakeBoard } from "../../../testing/server.ts";
import {
  boardAgent,
  commandLineServices,
  eventsOfKind,
  registrationIn,
  runCookout,
  runnerEventsIn,
  startRunner,
  testCookout,
  wakeBoard,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import type { Scope } from "effect";

type Needs = CommandLineNeeds | TestCookout | Scope.Scope;

const BRIGID = "brigid";
const SWITCHED = "wake-command-switched";
const ONE = 1;
const PRIVATE_FILE = 0o600;
const FLAGS = ["--allowedTools", "Bash(cookout:*)"];
const OLD_DEFAULT = ["claude", "-p", "--resume", "{session-id}", ...FLAGS];

const TRUST = `${process.cwd()} once: if Claude Code asks you to trust this folder`;

interface Registered {
  readonly joined: BoardAgent;
  readonly on: WakeBoard;
  readonly start: Effect.Effect<StartedRunner, never, Needs>;
}

function registeredWith(wake: readonly string[]): Effect.Effect<Registered, never, Needs> {
  return Effect.gen(function* joinWithWakeCommand() {
    const on = yield* wakeBoard;
    const joined = yield* boardAgent({ board: on, name: BRIGID });
    yield* runCookout({ args: ["join", "--as", BRIGID, "--wake", ...wake], env: joined.env });
    return { joined, on, start: startRunner({ COOKOUT_STATE_DIR: on.folder }) };
  });
}

function saying(text: string): unknown {
  return expect.stringContaining(text);
}

interface Started {
  readonly registration: Effect.Success<ReturnType<typeof registrationIn>>;
  readonly said: readonly unknown[];
  readonly switches: Effect.Success<ReturnType<typeof runnerEventsIn>>;
}

function startedOnce({ on, start }: Registered): Effect.Effect<Started, never, Needs> {
  return Effect.gen(function* startThenStop() {
    const runner = yield* start;
    const registration = yield* registrationIn(on.folder);
    const said = yield* runner.wakeCommandLines;
    const events = yield* runnerEventsIn(on);
    yield* runner.stop;
    return { registration, said, switches: eventsOfKind({ agent: BRIGID, type: SWITCHED })(events) };
  });
}

it.effect("a runner start switches a registration on the old default to claude --bg, naming its folder", () =>
  Effect.gen(function* switchedOnStart() {
    const registered = yield* registeredWith(["--", ...OLD_DEFAULT]);
    const { registration, said, switches } = yield* startedOnce(registered);
    const { env, harnessSession } = registered.joined;

    expect(registration).toStrictEqual({
      content: {
        agent: BRIGID,
        directory: process.cwd(),
        harness: "claude-code",
        path: env["PATH"],
        sessionId: harnessSession,
        url: registered.on.url,
        wakeCommand: ["claude", "--bg", "--resume", harnessSession, ...FLAGS],
      },
      mode: PRIVATE_FILE,
      stateFileExists: true,
    });
    expect(said).toMatchObject([{ agent: BRIGID, wakeCommand: "switched", warning: saying(TRUST) }]);
    expect(switches).toMatchObject([{ reason: saying(TRUST) }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a second runner start switches nothing and says nothing more", () =>
  Effect.gen(function* switchedOnce() {
    const registered = yield* registeredWith(["--", ...OLD_DEFAULT]);
    const first = yield* startedOnce(registered);
    const second = yield* startedOnce(registered);

    expect(second).toStrictEqual({ ...first, said: [] });
    expect(second.switches).toHaveLength(ONE);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a runner start says nothing about a registration on the default", () =>
  Effect.gen(function* alreadyDefault() {
    const { said } = yield* Effect.flatMap(registeredWith([]), startedOnce);

    expect(said).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each([
  { how: "the old default with another tool", wake: [...OLD_DEFAULT, "Bash(git:*)"] },
  { how: "another session's old default", wake: ["claude", "-p", "--resume", "another-session", ...FLAGS] },
  { how: "another program", wake: ["my-wake-script"] },
])(
  "a runner start leaves a wake command of the agent's own alone, and says how to switch it: $how",
  ({ wake }: { readonly wake: readonly string[] }) =>
    Effect.gen(function* leftAlone() {
      const registered = yield* registeredWith(["--", ...wake]);
      const before = yield* registrationIn(registered.on.folder);
      const { registration, said, switches } = yield* startedOnce(registered);

      expect(registration).toStrictEqual(before);
      expect(said).toMatchObject([{ agent: BRIGID, wakeCommand: "own", warning: saying("`cookout runner register`") }]);
      expect(switches).toStrictEqual([]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
