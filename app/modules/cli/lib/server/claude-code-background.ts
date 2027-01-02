import { Array as Arr, Effect, FileSystem, Function, Option, Path, Predicate, Schema, String as Str } from "effect";
import type {
  BackgroundSessions,
  MovedFile,
  OpenSession,
  RunBeside,
  StoppedSession,
  WakeCommand,
} from "./live-delivery-seam.ts";
import { claudeHome, lookUp } from "./claude-code-sessions.ts";
import type { Registration } from "./registrations.ts";
import { stateJson } from "./agent-session-state.ts";
import { turnProblem } from "./claude-code-turn.ts";

const PROGRAM = "claude";
const SETTINGS_FLAG = "--settings";
const RESUME_FLAG = "--resume";
const NEW_SESSION_FLAG = "--session-id";
const NEXT = 1;
const PRIVATE_FOLDER = 0o700;
const JOB_ID_LENGTH = 8;
const BACKGROUND = "bg";
const BUSY = "busy";
const COPIED = /started a (?:restricted )?copy as (?<copy>[\da-f][\da-f-]*)/u;
const MOVED_FOLDER = "sessions-from-earlier-boots";
const UNTRUSTED = /Workspace not trusted/u;
const backgroundFlags: ReadonlySet<string> = new Set(["--bg", "--background"]);

const JobSchema = Schema.Struct({ sessionId: Schema.String });
const JsonObject = Schema.Record(Schema.String, Schema.Unknown);
const decodeJob = stateJson(JobSchema);
const decodeObject = stateJson(JsonObject);
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

type Environment = Readonly<Record<string, string>>;

function isBackgroundFlag(word: string): boolean {
  return backgroundFlags.has(word);
}

function isProgram(word: string): boolean {
  return word === PROGRAM || Str.endsWith(`/${PROGRAM}`)(word);
}

function launcherOf(wakeCommand: WakeCommand): readonly string[] {
  const program = Option.map(Arr.findFirstIndex(wakeCommand, isProgram), (at) => at + NEXT);
  const end = Option.orElse(program, () => Arr.findFirstIndex(wakeCommand, isBackgroundFlag));
  return Arr.take(wakeCommand, Option.getOrElse(end, Function.constant(NEXT)));
}

function isKnownToClaude({
  sessionId = "",
}: Registration): Effect.Effect<boolean, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* findJob() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* claudeHome;
    if (Option.isNone(folder)) {
      return false;
    }
    const file = path.join(folder.value, "jobs", Str.takeLeft(sessionId, JOB_ID_LENGTH), "state.json");
    const text = yield* Effect.orElseSucceed(fs.readFileString(file), Function.constant(""));
    const job = yield* decodeJob(text);
    return Option.exists(job, (known) => known.sessionId === sessionId);
  });
}

function withEnvironment(settings: Readonly<Record<string, unknown>>, environment: Environment): Effect.Effect<string> {
  const { env } = settings;
  const own = Option.getOrElse(Option.liftPredicate(env, Predicate.isObject), () => ({}));
  return Effect.orDie(encodeJson({ ...settings, env: { ...own, ...environment } }));
}

function withSettings(wakeCommand: WakeCommand, environment: Environment): Effect.Effect<WakeCommand> {
  const at = Option.map(
    Arr.findFirstIndex(wakeCommand, (word) => word === SETTINGS_FLAG),
    (flag) => flag + NEXT,
  );
  const given = Option.flatMap(at, (index) => Arr.get(wakeCommand, index));
  return Effect.gen(function* passEnvironment() {
    if (Option.isNone(at) || Option.isNone(given)) {
      const settings = yield* withEnvironment({}, environment);
      return Arr.appendAll(wakeCommand, [SETTINGS_FLAG, settings]);
    }
    const own = yield* decodeObject(given.value);
    if (Option.isNone(own)) {
      return wakeCommand;
    }
    const settings = yield* withEnvironment(own.value, environment);
    return Arr.map(wakeCommand, (word, index) => {
      if (index === at.value) {
        return settings;
      }
      return word;
    });
  });
}

interface TurnFile {
  readonly kind?: string;
  readonly pid: number;
  readonly promptedAt?: number;
  readonly status?: string;
}

function turnOf({ promptedAt, status }: TurnFile): OpenSession["turn"] {
  if (Predicate.isUndefined(promptedAt)) {
    return "not-started";
  }
  if (status === BUSY) {
    return "going";
  }
  return "over";
}

function openSession(session: TurnFile): OpenSession {
  return { inBackground: session.kind === BACKGROUND, pid: session.pid, turn: turnOf(session) };
}

function movedInto(folder: string) {
  return (file: string): Effect.Effect<Option.Option<MovedFile>, never, FileSystem.FileSystem | Path.Path> =>
    Effect.gen(function* moveAside() {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const aside = path.join(folder, MOVED_FOLDER);
      yield* fs.makeDirectory(aside, { mode: PRIVATE_FOLDER, recursive: true });
      const own = yield* fs.makeTempDirectory({ directory: aside, prefix: "moved-" });
      const movedTo = path.join(own, path.basename(file));
      yield* fs.rename(file, movedTo);
      return { file, movedTo };
    }).pipe(Effect.option);
}

function clearLeftovers(
  registration: Registration,
): Effect.Effect<readonly MovedFile[], never, FileSystem.FileSystem | Path.Path> {
  return Effect.flatMap(lookUp(registration), ({ folder, fromEarlierBoot, open }) => {
    if (Option.isNone(folder) || Option.isSome(open)) {
      return Effect.succeed([]);
    }
    return Effect.map(Effect.forEach(fromEarlierBoot, movedInto(folder.value), { concurrency: 1 }), Arr.getSomes);
  });
}

function copyIn(output: string): Option.Option<string> {
  return Option.flatMap(Str.match(COPIED)(output), Arr.get(NEXT));
}

function copyStopped(copy: string, stopped: boolean): string {
  const started = `Claude Code started a copy of my session, ${copy}, which hasn't joined and can't answer as me`;
  if (stopped) {
    return `${started}, so the runner stopped it.`;
  }
  return `${started}. The runner couldn't stop it: run \`claude stop ${copy}\`.`;
}

function problemFor({ directory, wakeCommand }: Registration): BackgroundSessions["problemIn"] {
  return (output) => (run) => {
    if (UNTRUSTED.test(output)) {
      return Effect.succeedSome(
        `Claude Code doesn't trust ${directory}, so it won't start a background session there. Run \`claude\` in ` +
          `${directory} once and accept the trust prompt.`,
      );
    }
    return Effect.transposeOption(
      Option.map(copyIn(output), (copy) => {
        const stop = Arr.appendAll(launcherOf(wakeCommand), ["stop", copy] as const);
        return Effect.map(run(stop), (stopped) => copyStopped(copy, stopped));
      }),
    );
  };
}

function stopOf(registration: Registration): BackgroundSessions["stop"] {
  const { sessionId = "", wakeCommand } = registration;
  return (run: RunBeside): Effect.Effect<StoppedSession, never, FileSystem.FileSystem | Path.Path> =>
    Effect.gen(function* stopOpenSession() {
      const { open } = yield* lookUp(registration);
      const job = Option.flatMap(open, ({ jobId }) => Option.fromUndefinedOr(jobId));
      const session = Str.takeLeft(Option.getOrElse(job, Function.constant(sessionId)), JOB_ID_LENGTH);
      const stopped = yield* run(Arr.appendAll(launcherOf(wakeCommand), ["stop", session] as const));
      return { session, stopped };
    });
}

function backgroundOf(registration: Registration): Option.Option<BackgroundSessions> {
  const { sessionId, wakeCommand } = registration;
  if (Predicate.isUndefined(sessionId) || !Arr.some(wakeCommand, isBackgroundFlag)) {
    return Option.none();
  }
  const resumed = Arr.appendAll(launcherOf(wakeCommand), ["--bg", RESUME_FLAG, sessionId] as const);
  return Option.some({
    clearLeftovers: clearLeftovers(registration),
    command: (environment) =>
      Effect.flatMap(isKnownToClaude(registration), (known) => {
        if (known) {
          return Effect.succeed(resumed);
        }
        return withSettings(wakeCommand, environment);
      }),
    open: Effect.map(lookUp(registration), ({ open }) => Option.map(open, openSession)),
    problemIn: problemFor(registration),
    stop: stopOf(registration),
    turnProblem: turnProblem(registration),
  });
}

function startingNew(wakeCommand: WakeCommand, resumed: string): Option.Option<WakeCommand> {
  const resumes = Option.filter(
    Arr.findFirstIndex(wakeCommand, (word) => word === RESUME_FLAG),
    (at) => wakeCommand[at + NEXT] === resumed,
  );
  return Option.map(resumes, (at) =>
    Arr.map(wakeCommand, (word, index) => {
      if (index === at) {
        return NEW_SESSION_FLAG;
      }
      return word;
    }),
  );
}

function freshOf(registration: Registration): Option.Option<BackgroundSessions> {
  const { sessionId = "", wakeCommand } = registration;
  return Option.zipWith(
    backgroundOf(registration),
    startingNew(wakeCommand, sessionId),
    (background, command): BackgroundSessions => ({
      ...background,
      command: (environment) => withSettings(command, environment),
    }),
  );
}

export { backgroundOf, freshOf };
