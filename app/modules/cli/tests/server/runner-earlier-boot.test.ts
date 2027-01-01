import { Array as Arr, Effect, FileSystem, Schema } from "effect";
import type { BackgroundAgent, CommandLineNeeds, LeftSession } from "../../../testing/server.ts";
import {
  HOUR,
  SINCE_BOOT,
  backgroundAgent,
  bootedHost,
  commandLineServices,
  eventsOfKind,
  hostWithNoProc,
  leaveSession,
  mention,
  pidDomains,
  repliesTo,
  runnerEventsIn,
  testCookout,
  untilEvents,
  untilEventsNow,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const MOVED = "session-file-moved";
const JOB = "34517ba2";
const SUCCESS = 0;
const NOT_MOVED = 0;
const IN_ORDER = { concurrency: 1 } as const;
const isMoved = Schema.is(Schema.Struct({ movedTo: Schema.String }));

interface Leftover extends Omit<LeftSession, "claude"> {
  readonly clockMovedOn?: number;
  readonly how: string;
  readonly pidDomain?: string;
}

function exists(file: string): Effect.Effect<boolean, never, CommandLineNeeds> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) => Effect.orDie(fs.exists(file)));
}

function movedIn({ on }: BackgroundAgent): ReturnType<typeof runnerEventsIn> {
  return Effect.map(runnerEventsIn(on), eventsOfKind({ agent: "brigid", type: MOVED }));
}

function keptAside(events: readonly unknown[]): Effect.Effect<readonly boolean[], never, CommandLineNeeds> {
  return Effect.forEach(Arr.filter(events, isMoved), ({ movedTo }) => exists(movedTo), { concurrency: 1 });
}

it.effect.each<Leftover>([
  { how: "of a terminal session" },
  { how: "from the runner's own PID namespace, reused since", pid: process.pid, pidDomain: pidDomains.own },
  { how: "of a background session", named: { kind: "bg" } },
  { how: "whose pid another process has now", pid: process.pid },
])("a session file $how, left from an earlier boot, is moved aside and the wake starts the session itself", (left) =>
  Effect.gen(function* wokenDespiteLeftover() {
    const live = yield* Effect.flatMap(bootedHost({}), (runnerHost) => backgroundAgent({ runnerHost }));
    const named = { ...left.named, pidDomain: left.pidDomain ?? pidDomains.earlier };
    const file = yield* leaveSession({ ...left, claude: live.claude, named });
    const id = yield* wokenOnce(live);
    const exits = yield* untilEvents({ live, type: "exit" });
    const moved = yield* movedIn(live);
    const found = yield* Effect.all([keptAside(moved), exists(file), repliesTo({ ada: live.on.ada, id })], IN_ORDER);

    expect(exits).toMatchObject([{ exitCode: SUCCESS, messages: [id] }]);
    expect(moved).toMatchObject([{ file, messages: [id] }]);
    expect(found).toStrictEqual([[true], false, []]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each<Leftover>([
  { how: "updated since boot", named: { pidDomain: pidDomains.earlier }, updated: SINCE_BOOT },
  {
    clockMovedOn: HOUR + HOUR,
    how: "updated since boot, before the clock was moved on",
    named: { pidDomain: pidDomains.earlier },
    updated: SINCE_BOOT,
  },
  { how: "with no pidDomain" },
  { how: "from another machine", named: { pidDomain: pidDomains.otherMachine } },
  {
    how: "from the runner's own PID namespace, updated since boot",
    named: { pidDomain: pidDomains.own },
    updated: SINCE_BOOT,
  },
  { how: "of another session", named: { pidDomain: pidDomains.earlier, sessionId: "session-ada" } },
])("a session file $how is left alone", ({ clockMovedOn = NOT_MOVED, ...left }) =>
  Effect.gen(function* leftAlone() {
    const live = yield* Effect.flatMap(bootedHost({ clockMovedOn }), (runnerHost) => backgroundAgent({ runnerHost }));
    const file = yield* leaveSession({ ...left, claude: live.claude });
    yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* live.claude.until("start");
    const found = yield* Effect.all([exists(file), movedIn(live)], IN_ORDER);

    expect(found).toStrictEqual([true, []]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("with no /proc to tell an earlier boot by, every session file is left alone", () =>
  Effect.gen(function* noProc() {
    const live = yield* Effect.flatMap(hostWithNoProc, (runnerHost) => backgroundAgent({ runnerHost }));
    const file = yield* leaveSession({ claude: live.claude, named: { pidDomain: pidDomains.earlier } });
    yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* live.claude.until("start");
    const found = yield* Effect.all([exists(file), movedIn(live)], IN_ORDER);

    expect(found).toStrictEqual([true, []]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("while the session is open, an earlier boot's file that leads to it is left alone", () =>
  Effect.gen(function* openThroughWindow() {
    const live = yield* Effect.flatMap(bootedHost({}), (runnerHost) => backgroundAgent({ runnerHost }));
    const { claude } = live;
    const window = yield* leaveSession({ claude, named: { parkedJobId: JOB, pidDomain: pidDomains.earlier } });
    const job = { jobId: JOB, kind: "bg", sessionId: JOB };
    yield* leaveSession({ claude, named: job, pid: process.pid, updated: SINCE_BOOT });
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    const skips = yield* untilEventsNow({ live, type: "skip" });
    const found = yield* Effect.all([exists(window), claude.lines], IN_ORDER);

    expect(skips[SUCCESS]).toMatchObject({ messages: [id], reason: "session-busy" });
    expect(found).toStrictEqual([true, []]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session file whose pid is now a thread of another process is no open session", () =>
  Effect.gen(function* wokenDespiteThread() {
    const runnerHost = yield* bootedHost({ processOf: { [process.pid]: process.ppid } });
    const live = yield* backgroundAgent({ runnerHost });
    const named = { pidDomain: pidDomains.own };
    const file = yield* leaveSession({ claude: live.claude, named, pid: process.pid, updated: SINCE_BOOT });
    yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* live.claude.until("start");
    const found = yield* Effect.all([exists(file), movedIn(live)], IN_ORDER);

    expect(found).toStrictEqual([true, []]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("an interactive session whose pid is still its own process is busy", () =>
  Effect.gen(function* stillOpen() {
    const runnerHost = yield* bootedHost({ processOf: { [process.pid]: process.pid } });
    const live = yield* backgroundAgent({ runnerHost });
    const named = { pidDomain: pidDomains.own };
    yield* leaveSession({ claude: live.claude, named, pid: process.pid, updated: SINCE_BOOT });
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    const skips = yield* untilEventsNow({ live, type: "skip" });
    const lines = yield* live.claude.lines;

    expect(skips[SUCCESS]).toMatchObject({ messages: [id], reason: "session-busy" });
    expect(lines).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
