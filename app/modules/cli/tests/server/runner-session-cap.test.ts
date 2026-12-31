import { Array as Arr, Effect, FileSystem, String as Str } from "effect";
import type { BackgroundAgent, FakeSystemd, RunnerHost } from "../../../testing/server.ts";
import {
  ackAs,
  backgroundAgent,
  busctlThat,
  commandLineServices,
  eventsOfKind,
  fakeProcesses,
  fakeSystemd,
  leaveSession,
  mention,
  runnerEventsIn,
  statOf,
  testCookout,
  turnTaken,
  untilEvents,
  whilePassingTime,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const FIRST = 0;
const SUCCESS = 0;
const ONE = 1;
const TWO = 2;
const TRIES = 5;
const UNCAPPED = { agent: "brigid", type: "wake-run-memory-uncapped" };
const UNLISTED = 4_194_305;

function pidReusedIn(processes: string): string {
  const takenOver = `echo '${statOf(SUCCESS)}' > ${processes}/${String(UNLISTED)}/stat`;
  return `[ $method = attach ] && ${takenOver} && : > ${processes}/$session/task/$session/children\nexit 0`;
}

function isStart(call: string): boolean {
  return Str.includes("StartTransientUnit")(call);
}

function movedAlone(pid: number | string): unknown {
  return expect.stringMatching(new RegExp(` AttachProcessesToUnit ssau \\S+ {2}1 ${String(pid)}$`, "u"));
}

function helpersOf(pid: number): Effect.Effect<readonly string[], never, FileSystem.FileSystem> {
  return Effect.gen(function* readChildren() {
    const fs = yield* FileSystem.FileSystem;
    const text = yield* Effect.orDie(fs.readFileString(`/proc/${String(pid)}/task/${String(pid)}/children`));
    return Str.split(" ")(Str.trim(text));
  });
}

function deliveredLive(live: BackgroundAgent): ReturnType<typeof untilEvents> {
  return Effect.gen(function* deliverOneMore() {
    const id = yield* mention({ ada: live.on.ada, text: "@brigid how is it going?" });
    yield* live.claude.until("live");
    yield* ackAs({ id, live });
    return yield* untilEvents({ live, type: "delivered-live" });
  });
}

interface MidTurn {
  readonly id: Effect.Success<ReturnType<typeof mention>>;
  readonly pid: number;
}

interface Capping {
  readonly calls: readonly string[];
  readonly pid: number;
  readonly uncapped: Effect.Success<ReturnType<typeof untilEvents>>;
}

type Living = Effect.Services<ReturnType<typeof backgroundAgent>>;

function cappingSoFar(live: BackgroundAgent, systemd: FakeSystemd): Effect.Effect<Capping, never, Living> {
  return Effect.gen(function* readCapping() {
    const { pid = SUCCESS } = yield* live.claude.until("turn");
    const uncapped = yield* Effect.map(runnerEventsIn(live.on), eventsOfKind(UNCAPPED));
    const calls = yield* systemd.calls;
    return { calls, pid, uncapped };
  });
}

function agentOn({ bin }: FakeSystemd, runnerHost?: RunnerHost): ReturnType<typeof backgroundAgent> {
  return backgroundAgent({ env: { PATH: `${bin}:/usr/bin:/bin` }, runnerHost });
}

function midTurn(live: BackgroundAgent): Effect.Effect<MidTurn, never, Living> {
  return Effect.gen(function* startTurn() {
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    const { pid = SUCCESS } = yield* live.claude.until("turn");
    return { id, pid };
  });
}

it.effect("a process that exits while its session is moved leaves neither the session nor its others uncapped", () =>
  Effect.gen(function* helperExits() {
    const systemd = yield* fakeSystemd(busctlThat.losesHelpers);
    const live = yield* agentOn(systemd);
    yield* live.claude.mark("helpers");
    yield* wokenOnce(live);
    const { calls, pid, uncapped } = yield* cappingSoFar(live, systemd);
    const helpers = yield* helpersOf(pid);

    expect(uncapped).toStrictEqual([]);
    expect(calls[FIRST]).toContain(` PIDs au 1 ${String(pid)} `);
    expect(helpers).toHaveLength(ONE);
    expect(calls).toStrictEqual(expect.arrayContaining([movedAlone(pid), ...Arr.map(helpers, movedAlone)]));
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a process of the session that systemd won't move is logged, and the session keeps its cap", () =>
  Effect.gen(function* helpersRefused() {
    const systemd = yield* fakeSystemd(busctlThat.refusesHelpers);
    const live = yield* agentOn(systemd);
    yield* live.claude.mark("helpers");
    const id = yield* wokenOnce(live);
    const uncapped = yield* untilEvents({ live, type: UNCAPPED.type });
    const calls = yield* systemd.calls;

    expect(uncapped).toMatchObject([
      { messages: [id], reason: "not every process of the session could be moved: busctl exited 1: not yours" },
    ]);
    expect(Arr.filter(calls, isStart)).toHaveLength(ONE);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session left uncapped gets its cap at the next mention delivered into it", () =>
  Effect.gen(function* cappedLater() {
    const systemd = yield* fakeSystemd(busctlThat.failsUntil("fixed"));
    const live = yield* agentOn(systemd);
    yield* wokenOnce(live);
    yield* untilEvents({ live, type: UNCAPPED.type });
    yield* systemd.allow("fixed");
    yield* deliveredLive(live);
    const { calls, pid, uncapped } = yield* cappingSoFar(live, systemd);

    expect(uncapped).toHaveLength(ONE);
    expect(Arr.drop(calls, TRIES)).toStrictEqual([expect.stringContaining("StartTransientUnit"), movedAlone(pid)]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session that still can't be capped at a live delivery is logged with that mention", () =>
  Effect.gen(function* stillUncapped() {
    const systemd = yield* fakeSystemd(busctlThat.refuses);
    const live = yield* agentOn(systemd);
    const first = yield* wokenOnce(live);
    yield* untilEvents({ live, type: UNCAPPED.type });
    const delivered = yield* deliveredLive(live);
    const uncapped = yield* untilEvents({ count: TWO, live, type: UNCAPPED.type });

    expect(Arr.map(uncapped, ({ messages }) => messages)).toStrictEqual([
      [first],
      ...Arr.map(delivered, ({ messages }) => messages),
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session the user has open in a terminal gets no cap from a mention delivered into it", () =>
  Effect.gen(function* interactiveSession() {
    const systemd = yield* fakeSystemd(busctlThat.refuses);
    const live = yield* agentOn(systemd);
    yield* live.claude.mark("interactive");
    yield* wokenOnce(live);
    yield* untilEvents({ live, type: UNCAPPED.type });
    yield* deliveredLive(live);
    const calls = yield* systemd.calls;

    expect(calls).toHaveLength(TRIES);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session already in its scope isn't moved again", () =>
  Effect.gen(function* alreadyCapped() {
    const systemd = yield* fakeSystemd(busctlThat.acceptsAll);
    const processes = yield* fakeProcesses;
    const live = yield* backgroundAgent({ env: { PATH: systemd.bin }, runnerHost: processes.runnerHost });
    const { id, pid } = yield* midTurn(live);
    yield* processes.add({ cgroup: `/app.slice/cookout-session-${String(pid)}.scope`, pid });
    yield* turnTaken({ id, live });
    yield* deliveredLive(live);
    const calls = yield* systemd.calls;

    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("only the session's own processes are moved: not one in another cgroup, nor one that took over a pid", () =>
  Effect.gen(function* pidTakenOver() {
    const processes = yield* fakeProcesses;
    const systemd = yield* fakeSystemd(pidReusedIn(processes.folder));
    const live = yield* agentOn(systemd, processes.runnerHost);
    const { id, pid } = yield* midTurn(live);
    yield* Effect.forEach(
      [
        { cgroup: "/one", pid: UNLISTED },
        { cgroup: "/another", pid: UNLISTED + ONE },
        { cgroup: "/one", children: `${String(UNLISTED)} ${String(UNLISTED + ONE)}`, pid },
      ],
      processes.add,
      { concurrency: 1, discard: true },
    );
    yield* turnTaken({ id, live });
    const calls = yield* systemd.calls;

    expect(calls).toStrictEqual([expect.stringContaining("StartTransientUnit"), movedAlone(pid)]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session whose process was replaced as it started is capped as its new process", () =>
  Effect.gen(function* processReplaced() {
    const systemd = yield* fakeSystemd(busctlThat.takesOnly(process.pid));
    const processes = yield* fakeProcesses;
    const live = yield* agentOn(systemd, processes.runnerHost);
    const { pid } = yield* midTurn(live);
    yield* Effect.andThen(processes.add({ cgroup: "/one", pid }), processes.add({ cgroup: "/one", pid: process.pid }));
    yield* Effect.andThen(
      whilePassingTime(systemd.called),
      leaveSession({ claude: live.claude, named: { kind: "bg" }, pid: process.pid }),
    );
    yield* Effect.andThen(live.claude.kill(pid), untilEvents({ live, type: "exit" }));
    const starts = yield* Effect.map(systemd.calls, Arr.filter(isStart));

    expect(starts).toStrictEqual([
      expect.stringContaining(` PIDs au 1 ${String(pid)} `),
      expect.stringContaining(` PIDs au 1 ${String(process.pid)} `),
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session whose process ends before it can be moved is logged with its pid", () =>
  Effect.gen(function* processEnded() {
    const systemd = yield* fakeSystemd(busctlThat.acceptsAll);
    const live = yield* agentOn(systemd, (yield* fakeProcesses).runnerHost);
    const { pid } = yield* midTurn(live);
    const uncapped = yield* untilEvents({ live, type: UNCAPPED.type });
    const calls = yield* systemd.calls;

    expect(uncapped).toMatchObject([{ reason: `the session's process ${String(pid)} has ended` }]);
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
