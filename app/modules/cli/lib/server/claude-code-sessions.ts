import {
  Array as Arr,
  Effect,
  FileSystem,
  Function,
  Option,
  Path,
  Predicate,
  Result,
  Schema,
  String as Str,
} from "effect";
import { claudeConfigDir, home } from "../../../config/server.ts";
import type { Registration } from "./registrations.ts";
import { isAlive } from "./process-alive.ts";
import { isFromEarlierBoot } from "./this-boot.ts";
import { stateJson } from "./agent-session-state.ts";

const SessionFileSchema = Schema.Struct({
  cwd: Schema.optionalKey(Schema.String),
  jobId: Schema.optionalKey(Schema.String),
  kind: Schema.optionalKey(Schema.String),
  messagingSocketPath: Schema.optionalKey(Schema.String),
  parkedJobId: Schema.optionalKey(Schema.String),
  peerProtocol: Schema.optionalKey(Schema.Unknown),
  pid: Schema.Int,
  pidDomain: Schema.optionalKey(Schema.String),
  promptedAt: Schema.optionalKey(Schema.Finite),
  sessionId: Schema.String,
  status: Schema.optionalKey(Schema.String),
});

type SessionFile = typeof SessionFileSchema.Type;

interface FoundFile {
  readonly file: string;
  readonly session: SessionFile;
}

interface Lookup {
  readonly folder: Option.Option<string>;
  readonly fromEarlierBoot: readonly string[];
  readonly open: Option.Option<SessionFile>;
}

const decodeSessionFile = stateJson(SessionFileSchema);
const nothingToLookUp: Lookup = { folder: Option.none(), fromEarlierBoot: [], open: Option.none() };

const claudeHome: Effect.Effect<Option.Option<string>, never, Path.Path> = Effect.gen(function* claudeConfigFolder() {
  const path = yield* Path.Path;
  const configured = yield* Effect.orDie(claudeConfigDir);
  const homeFolder = yield* Effect.orDie(home);
  if (Str.isNonEmpty(configured)) {
    return Option.some(configured);
  }
  return Option.map(Option.liftPredicate(homeFolder, Str.isNonEmpty), (folder) => path.join(folder, ".claude"));
});

function sessionFilesIn(folder: string): Effect.Effect<readonly FoundFile[], never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* readSessionFiles() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const sessions = path.join(folder, "sessions");
    const names = yield* Effect.orElseSucceed(fs.readDirectory(sessions), Arr.empty);
    function readOne(name: string): Effect.Effect<Option.Option<FoundFile>> {
      const file = path.join(sessions, name);
      const text = Effect.orElseSucceed(fs.readFileString(file), Function.constant(""));
      return Effect.map(
        Effect.flatMap(text, decodeSessionFile),
        Option.map((session) => ({ file, session })),
      );
    }
    const read = yield* Effect.forEach(Arr.filter(names, Str.endsWith(".json")), readOne, { concurrency: 1 });
    return Arr.getSomes(read);
  });
}

function registeredSession(registration: Registration): Option.Option<string> {
  return Option.fromUndefinedOr(registration.sessionId);
}

function isParked(file: SessionFile): boolean {
  return Predicate.isString(file.parkedJobId);
}

function namingSession(files: readonly FoundFile[], registered: string): readonly FoundFile[] {
  const naming = Arr.filter(files, ({ session }) => session.sessionId === registered);
  const parked = new Set(
    Arr.filterMap(naming, ({ session }) => Result.fromNullishOr(session.parkedJobId, Function.constVoid)),
  );
  const jobs = Arr.filter(
    files,
    ({ session: { jobId, sessionId } }) => sessionId !== registered && Predicate.isString(jobId) && parked.has(jobId),
  );
  return [...naming, ...jobs];
}

function openAmong(
  files: readonly FoundFile[],
): Effect.Effect<Option.Option<SessionFile>, never, FileSystem.FileSystem | Path.Path> {
  const sessions = Arr.map(files, ({ session }) => session);
  const unparked = Arr.filter(sessions, (session) => !isParked(session));
  return Effect.map(
    Effect.filter(unparked, ({ pid }) => isAlive(pid), { concurrency: 1 }),
    Arr.head,
  );
}

function isLeftover({ file, session }: FoundFile): Effect.Effect<boolean, never, FileSystem.FileSystem> {
  return isFromEarlierBoot({ file, pidDomain: Option.fromUndefinedOr(session.pidDomain) });
}

function lookUp(registration: Registration): Effect.Effect<Lookup, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* findOpenSession() {
    const registered = registeredSession(registration);
    const folder = yield* claudeHome;
    if (Option.isNone(registered) || Option.isNone(folder)) {
      return nothingToLookUp;
    }
    const files = yield* sessionFilesIn(folder.value);
    const naming = namingSession(files, registered.value);
    const leftovers = yield* Effect.filter(naming, isLeftover, { concurrency: 1 });
    const open = yield* openAmong(Arr.difference(naming, leftovers));
    return { folder, fromEarlierBoot: Arr.map(leftovers, ({ file }) => file), open };
  });
}

export { type Lookup, type SessionFile, claudeHome, lookUp };
