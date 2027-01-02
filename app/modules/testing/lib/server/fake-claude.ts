import { Array as Arr, Effect, FileSystem, Function, Option, Path, Schedule, Schema, String as Str } from "effect";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import { parseLine } from "./cli.ts";

type Files = FileSystem.FileSystem | Path.Path;

const LineSchema = Schema.Struct({
  environment: Schema.optionalKey(Schema.String),
  event: Schema.String,
  flags: Schema.optionalKey(Schema.Array(Schema.String)),
  isNew: Schema.optionalKey(Schema.Boolean),
  line: Schema.optionalKey(Schema.String),
  pid: Schema.optionalKey(Schema.Int),
  prompt: Schema.optionalKey(Schema.String),
  sessionId: Schema.optionalKey(Schema.String),
});

type FakeClaudeLine = typeof LineSchema.Type;

type Mark =
  | "broken"
  | "copies"
  | "deaf"
  | "end-turn"
  | "finish-job"
  | "hearing"
  | "helpers"
  | "interactive"
  | "late"
  | "logged-out"
  | "overloaded"
  | "prompt"
  | "slow"
  | "stop"
  | "transcript"
  | "unresumable"
  | "unstoppable"
  | "untrusted";

interface FakeClaude {
  readonly command: readonly string[];
  readonly folder: string;
  readonly program: string;
  readonly gone: Effect.Effect<void>;
  readonly kill: (pid: number) => Effect.Effect<void>;
  readonly lines: Effect.Effect<readonly FakeClaudeLine[]>;
  readonly mark: (name: Mark) => Effect.Effect<void>;
  readonly until: (event: string, count?: number) => Effect.Effect<FakeClaudeLine>;
}

const SCRIPT = new URL("../../../../../scripts/fake-claude.ts", import.meta.url);
const FLAGS = ["--bg", "--resume", "{session-id}", "--allowedTools", "Bash(cookout:*)"] as const;
const EXECUTABLE = 0o755;
const ONE = 1;
const POLL = Schedule.spaced("20 millis");
const isLine = Schema.is(LineSchema);

interface Nth {
  readonly count: number;
  readonly event: string;
}

function nthOf({ count, event }: Nth, lines: readonly FakeClaudeLine[]): Option.Option<FakeClaudeLine> {
  const found = Arr.filter(lines, (line) => line.event === event);
  return Arr.get(found, count - ONE);
}

function linesIn(log: string): readonly FakeClaudeLine[] {
  const written = Arr.filter(Str.split("\n")(log), Str.isNonEmpty);
  return Arr.filter(Arr.map(written, parseLine), isLine);
}

function killed(pid: string): Effect.Effect<void> {
  return Effect.ignore(Effect.try({ catch: Function.constant(pid), try: () => process.kill(Number(pid), "SIGKILL") }));
}

type Installed = Pick<FakeClaude, "command" | "folder" | "program">;

const installed: Effect.Effect<Installed, never, Files | Scope.Scope> = Effect.gen(function* installFakeClaude() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const script = yield* path.fromFileUrl(SCRIPT);
  const folder = yield* fs.makeTempDirectoryScoped({ prefix: "cc-" });
  const program = path.join(folder, "claude");
  const wrapper = `#!/bin/sh\nexec '${process.execPath}' '${script}' '${folder}' "$@"\n`;
  yield* fs.makeDirectory(path.join(folder, "sessions"));
  yield* fs.writeFileString(program, wrapper, { mode: EXECUTABLE });
  return { command: [process.execPath, script, folder, ...FLAGS], folder, program };
}).pipe(Effect.orDie);

function killedAtTheEnd(file: string): Effect.Effect<void, never, FileSystem.FileSystem | Scope.Scope> {
  return Effect.gen(function* killSessionsAtTheEnd() {
    const fs = yield* FileSystem.FileSystem;
    const pids = Effect.orElseSucceed(fs.readFileString(file), () => "");
    const started = Effect.map(pids, (text) => Arr.filter(Str.split("\n")(text), Str.isNonEmpty));
    const killAll = Effect.flatMap(started, Effect.forEach(killed, { concurrency: 1, discard: true }));
    yield* Effect.addFinalizer(() => killAll);
  });
}

function untilIn(lines: FakeClaude["lines"]): FakeClaude["until"] {
  return (event, count = ONE) => {
    const found = Effect.map(lines, (logged) => nthOf({ count, event }, logged));
    const polled = Effect.repeat(found, { schedule: POLL, until: Option.isSome });
    return TestClock.withLive(Effect.orDie(Effect.flatMap(polled, Effect.fromOption)));
  };
}

const fakeClaude: Effect.Effect<FakeClaude, never, Files | Scope.Scope> = Effect.gen(function* makeFakeClaude() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const claude = yield* installed;
  const { folder } = claude;
  yield* killedAtTheEnd(path.join(folder, "pids"));
  const text = Effect.orElseSucceed(fs.readFileString(path.join(folder, "claude.log")), () => "");
  const lines = Effect.map(text, linesIn);
  const sessionsUp = Effect.orDie(fs.readDirectory(path.join(folder, "sessions")));
  return {
    ...claude,
    gone: TestClock.withLive(
      Effect.asVoid(Effect.repeat(sessionsUp, { schedule: POLL, until: Arr.isReadonlyArrayEmpty })),
    ),
    kill: (pid: number) => Effect.sync(() => process.kill(pid, "SIGKILL")),
    lines,
    mark: (name: Mark) => Effect.orDie(fs.writeFileString(path.join(folder, name), "")),
    until: untilIn(lines),
  };
}).pipe(Effect.orDie);

export { type FakeClaude, type FakeClaudeLine, fakeClaude };
