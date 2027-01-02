import { Array as Arr, Effect, Option, Schema, String as Str } from "effect";
import type { BackgroundAgent, FakeClaude, FakeClaudeLine } from "../../../testing/server.ts";
import {
  ackAs,
  backgroundAgent,
  commandLineServices,
  eventsOfKind,
  leaveSession,
  mention,
  parseLine,
  pidDomains,
  repliesTo,
  runCookout,
  runnerEventsIn,
  testCookout,
  untilEvents,
  untilEventsNow,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";

const BRIGID = "brigid";
const ONE = 1;
const TWO = 2;
const FAILED = 1;
const SUCCESS = 0;
const FLAGS = ["--allowedTools", "Bash(cookout:*)"];
const noFlags: readonly string[] = [];

function promptsIn(lines: readonly FakeClaudeLine[]): readonly string[] {
  return Arr.getSomes(Arr.map(lines, ({ prompt }) => Option.fromUndefinedOr(prompt)));
}

function pidsIn(lines: readonly FakeClaudeLine[]): ReadonlySet<number> {
  return new Set(Arr.getSomes(Arr.map(lines, ({ pid }) => Option.fromUndefinedOr(pid))));
}

function flagsOf({ claude }: BackgroundAgent, count = ONE): Effect.Effect<readonly string[]> {
  return Effect.map(claude.until("start", count), ({ flags = [] }) => flags);
}

it.effect(
  "a mention starts the session in the background, and a job of its turn outlives the turn and the runner",
  () =>
    Effect.gen(function* outlives() {
      const live = yield* backgroundAgent({});
      const id = yield* wokenOnce(live);
      const exits = yield* untilEvents({ live, type: "exit" });
      yield* Effect.andThen(live.runner.stop, live.claude.mark("finish-job"));
      yield* live.claude.until("job-finished");
      const lines = yield* live.claude.lines;

      expect(exits).toMatchObject([{ exitCode: SUCCESS, messages: [id] }]);
      expect(Arr.map(lines, ({ event }) => event)).toStrictEqual(["start", "turn", "job-finished"]);
      expect(promptsIn(lines)).toStrictEqual([expect.stringContaining(`"id":${String(id)},`)]);
      expect(pidsIn(lines).size).toBe(ONE);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a mention after the turn goes into the session that is still up, with no new wake run", () =>
  Effect.gen(function* deliveredLive() {
    const live = yield* backgroundAgent({});
    yield* wokenOnce(live);
    const second = yield* mention({ ada: live.on.ada, text: "@brigid how is the job?" });
    const line = yield* live.claude.until("live");
    yield* ackAs({ id: second, live });
    const delivered = yield* untilEvents({ live, type: "delivered-live" });
    const events = yield* runnerEventsIn(live.on);

    expect(delivered).toMatchObject([{ messages: [second] }]);
    expect(line.line).toContain("how is the job?");
    expect(eventsOfKind({ agent: BRIGID, type: "wake-run-start" })(events)).toHaveLength(ONE);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each([
  { given: noFlags, how: "no settings of its own", settings: {} },
  {
    given: ["--settings", '{"crossSessionInbound":"accept"}'],
    how: "settings of its own",
    settings: { crossSessionInbound: "accept" },
  },
])(
  "the session gets the wake run's environment through its settings, not the shared Claude Code service's, with $how",
  ({ given, settings }: { readonly given: readonly string[]; readonly settings: object }) =>
    Effect.gen(function* passedInSettings() {
      const live = yield* backgroundAgent({ command: (claude) => [...claude.command, ...given] });
      yield* wokenOnce(live);
      const { environment, flags = [] } = yield* live.claude.until("start");
      const passed = Arr.map(Arr.takeRight(flags, ONE), parseLine);

      expect(Arr.take(flags, FLAGS.length)).toStrictEqual(FLAGS);
      expect(passed).toStrictEqual([
        {
          ...settings,
          env: {
            COOKOUT_STATE_DIR: live.on.folder,
            COOKOUT_URL: live.on.url,
            COOKOUT_WAKE_RUN: "1",
            PATH: live.brigid.env["PATH"],
          },
        },
      ]);
      expect(environment).not.toContain("COOKOUT_");
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a settings file of the wake command's own is left as it is", () =>
  Effect.gen(function* settingsFile() {
    const given = ["--settings", "/etc/brigid.json"];
    const live = yield* backgroundAgent({ command: (claude) => [...claude.command, ...given] });
    yield* wokenOnce(live);
    const flags = yield* flagsOf(live);

    expect(flags).toStrictEqual([...FLAGS, ...given]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

function asClaude({ program }: FakeClaude): readonly string[] {
  return [program, "--bg", "--resume", "{session-id}", ...FLAGS];
}

function throughNode({ command }: FakeClaude): readonly string[] {
  return command;
}

it.effect.each([
  { command: throughNode, how: "through another program" },
  { command: asClaude, how: "as claude" },
])(
  "a session that has stopped is started again by the next mention, with no flags, when run $how",
  ({ command }: { readonly command: (claude: FakeClaude) => readonly string[] }) =>
    Effect.gen(function* startedAgain() {
      const live = yield* backgroundAgent({ command });
      yield* wokenOnce(live);
      yield* live.claude.mark("finish-job");
      yield* live.claude.mark("stop");
      yield* live.claude.gone;
      const second = yield* mention({ ada: live.on.ada, text: "@brigid again" });
      const flags = yield* flagsOf(live, TWO);
      const replies = yield* repliesTo({ ada: live.on.ada, id: second });

      expect(flags).toStrictEqual([]);
      expect(replies).toStrictEqual([]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each([
  {
    mark: "untrusted" as const,
    says: "Claude Code doesn't trust",
  },
  {
    mark: "copies" as const,
    says: "Claude Code started a copy of my session, 0aad7dd5, which hasn't joined and can't answer as me, so the runner stopped it.",
  },
])(
  "a start that Claude Code turns down ($mark) is a failed wake run whose reply and log say why",
  ({ mark, says }: { readonly mark: "copies" | "untrusted"; readonly says: string }) =>
    Effect.gen(function* turnedDown() {
      const live = yield* backgroundAgent({});
      yield* live.claude.mark(mark);
      const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
      const exits = yield* untilEventsNow({ count: TWO, live, type: "exit" });
      yield* live.runner.stdoutLines(TWO);
      const replies = yield* repliesTo({ ada: live.on.ada, id });
      const status = yield* runCookout({ args: ["runner", "status"], env: { COOKOUT_STATE_DIR: live.on.folder } });

      expect(status.stdout).toContain(`exited 1 (${says}`);
      expect(replies).toStrictEqual([expect.stringContaining(says), expect.stringContaining(says)]);
      expect(exits).toMatchObject([
        { error: { code: "wake_command_failed" }, exitCode: FAILED },
        { error: { code: "wake_command_failed" }, exitCode: FAILED },
      ]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

const ALL_SAY = [true, true, true, true];
const STOP = ["stop", "0aad7dd5"];
const isFailedExit = Schema.is(Schema.Struct({ error: Schema.Struct({ message: Schema.String }) }));

function stopsIn(lines: readonly FakeClaudeLine[]): readonly FakeClaudeLine["flags"][] {
  return Arr.map(
    Arr.filter(lines, ({ event }) => event === "stop"),
    ({ flags }) => flags,
  );
}

function saysInError(says: string): (exit: unknown) => boolean {
  return (exit) => isFailedExit(exit) && Str.includes(says)(exit.error.message);
}

it.effect.each([
  { how: "is stopped", marks: [] as const, says: "so the runner stopped it." },
  {
    how: "that won't stop is left to the user",
    marks: ["unstoppable"] as const,
    says: "The runner couldn't stop it: run `claude stop 0aad7dd5`.",
  },
])(
  "a copy of a session another process has open $how, as the reply and the log say",
  ({ marks, says }: { readonly marks: readonly "unstoppable"[]; readonly says: string }) =>
    Effect.gen(function* copyStopped() {
      const live = yield* backgroundAgent({});
      const { claude } = live;
      yield* Effect.forEach(marks, claude.mark, { concurrency: 1, discard: true });
      yield* leaveSession({ claude, named: { kind: "bg", pidDomain: pidDomains.otherMachine } });
      const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
      const exits = yield* untilEventsNow({ count: TWO, live, type: "exit" });
      const replies = yield* Effect.andThen(live.runner.stdoutLines(TWO), repliesTo({ ada: live.on.ada, id }));
      const lines = yield* claude.lines;

      expect(stopsIn(lines)).toStrictEqual([STOP, STOP]);
      expect([...Arr.map(replies, Str.includes(says)), ...Arr.map(exits, saysInError(says))]).toStrictEqual(ALL_SAY);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a claude --bg that exits non-zero saying nothing known is a failed wake run with its exit code", () =>
  Effect.gen(function* failedStart() {
    const live = yield* backgroundAgent({});
    yield* live.claude.mark("broken");
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* untilEventsNow({ count: TWO, live, type: "exit" });
    yield* live.runner.stdoutLines(TWO);
    const [first] = yield* repliesTo({ ada: live.on.ada, id });

    expect(first).toBe("brigid: My wake run exited 1.");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each([
  { mark: "logged-out" as const, says: "Claude Code couldn't log in (authentication_failed)." },
  { mark: "overloaded" as const, says: "Claude Code's turn ended in an API error (server_error)." },
])(
  "a session that starts but whose turn ends in an API error ($mark) is a failed wake run whose reply and log say why",
  ({ mark, says }: { readonly mark: "logged-out" | "overloaded"; readonly says: string }) =>
    Effect.gen(function* failedTurn() {
      const live = yield* backgroundAgent({});
      yield* Effect.forEach([mark, "end-turn"] as const, live.claude.mark, { concurrency: 1, discard: true });
      const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
      const exits = yield* untilEvents({ live, type: "exit" });
      const [printed] = yield* live.runner.stdoutLines(ONE);
      const replies = yield* repliesTo({ ada: live.on.ada, id });

      expect(exits).toMatchObject([{ error: { code: "wake_command_failed" }, exitCode: FAILED, messages: [id] }]);
      expect(Arr.map(exits, saysInError(says))).toStrictEqual([true]);
      expect(printed).toMatchObject({ exitCode: FAILED, messages: [id], type: "wake-run" });
      expect(replies).toStrictEqual([expect.stringContaining(`brigid: My wake run failed: ${says}`)]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a turn whose API error is written only after the session says it is over is still a failed wake run", () =>
  Effect.gen(function* lateTranscript() {
    const live = yield* backgroundAgent({});
    const { claude } = live;
    yield* Effect.forEach(["overloaded", "late", "end-turn"] as const, claude.mark, { concurrency: 1, discard: true });
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* claude.until("idle");
    yield* Effect.andThen(TestClock.adjust("2 seconds"), claude.mark("transcript"));
    const exits = yield* untilEvents({ live, type: "exit" });

    expect(exits).toMatchObject([{ exitCode: FAILED, messages: [id] }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a started session the runner can't find ends its wake run after a minute, with no failure", () =>
  Effect.gen(function* neverFound() {
    const live = yield* backgroundAgent({ env: { CLAUDE_CONFIG_DIR: "" } });
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* live.claude.until("turn");
    yield* ackAs({ id, live });
    const exits = yield* untilEvents({ live, type: "exit" });

    expect(exits).toMatchObject([{ exitCode: SUCCESS, messages: [id] }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
