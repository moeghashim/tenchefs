import { Array as Arr, Effect, FileSystem, Function, Option, Path, Schedule, Schema, String as Str } from "effect";
import type { Registration } from "./registrations.ts";
import { claudeHome } from "./claude-code-sessions.ts";
import { stateJson } from "./agent-session-state.ts";

const LOGIN_REFUSED = "authentication_failed";
const TRANSCRIPT_WITHIN = "10 seconds";
const POLL = Schedule.spaced("1 second");

const SpokenSchema = Schema.Struct({
  error: Schema.optionalKey(Schema.String),
  isApiErrorMessage: Schema.optionalKey(Schema.Boolean),
  isSidechain: Schema.optionalKey(Schema.Boolean),
  type: Schema.Literals(["assistant", "user"]),
});

type Spoken = typeof SpokenSchema.Type;
type Files = FileSystem.FileSystem | Path.Path;

const decodeSpoken = stateJson(SpokenSchema);

function transcriptOf({ sessionId = "" }: Registration): Effect.Effect<Option.Option<string>, never, Files> {
  return Effect.gen(function* findTranscript() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* Effect.flatMap(claudeHome, Effect.fromOption);
    const projects = path.join(folder, "projects");
    const names = yield* fs.readDirectory(projects);
    const files = Arr.map(names, (name) => path.join(projects, name, `${sessionId}.jsonl`));
    const found = yield* Effect.filter(files, (file) => fs.exists(file), { concurrency: 1 });
    return yield* Effect.fromOption(Arr.head(found));
  }).pipe(Effect.option);
}

function isSpoken(line: string): Effect.Effect<boolean> {
  return Effect.map(
    decodeSpoken(line),
    Option.exists(({ isSidechain }) => isSidechain !== true),
  );
}

function lastSpokenIn(transcript: string): Effect.Effect<Option.Option<Spoken>, never, FileSystem.FileSystem> {
  return Effect.gen(function* readLastMessage() {
    const fs = yield* FileSystem.FileSystem;
    const text = yield* Effect.orElseSucceed(fs.readFileString(transcript), Function.constant(""));
    const newestFirst = Arr.reverse(Str.split(text, "\n"));
    const line = yield* Effect.findFirst(newestFirst, isSpoken);
    return yield* decodeSpoken(Option.getOrElse(line, Function.constant("")));
  });
}

function isAnswered(last: Option.Option<Spoken>): boolean {
  return Option.exists(last, ({ type }) => type === "assistant");
}

function problemFor({ directory }: Registration) {
  return ({ error = "unknown" }: Spoken): string => {
    if (error === LOGIN_REFUSED) {
      return (
        `Claude Code couldn't log in (${error}). Run \`claude\` in ${directory} and check that it is logged in. If it ` +
        "is, its background service may have started without your login: `claude daemon stop --any` stops it and " +
        "every background session, and the next mention starts it again."
      );
    }
    return `Claude Code's turn ended in an API error (${error}).`;
  };
}

function failedTurn(registration: Registration): Effect.Effect<Option.Option<Spoken>, never, Files> {
  return Effect.gen(function* findFailedTurn() {
    const transcript = yield* Effect.flatMap(transcriptOf(registration), Effect.fromOption);
    const answered = Effect.repeat(lastSpokenIn(transcript), { schedule: POLL, until: isAnswered });
    const last = yield* Effect.timeoutOption(answered, TRANSCRIPT_WITHIN);
    return Option.filter(Option.flatten(last), ({ isApiErrorMessage }) => isApiErrorMessage === true);
  }).pipe(Effect.orElseSucceed(Option.none));
}

function turnProblem(registration: Registration): Effect.Effect<Option.Option<string>, never, Files> {
  return Effect.map(failedTurn(registration), Option.map(problemFor(registration)));
}

export { turnProblem };
