import { Array as Arr, Effect, Option, Path, String as Str, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { isStillThere, processAt, treeOf } from "./processes.ts";
import type { FileSystem } from "effect";
import type { FoundProcess } from "./processes.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

interface Uncapped {
  readonly reason: string;
  readonly worthAnotherTry: boolean;
}

interface SessionMemory {
  readonly cap: (pid: number) => Effect.Effect<Option.Option<Uncapped>, never, Needs>;
  readonly wasStopped: (pid: number) => Effect.Effect<boolean, never, Needs>;
}

interface Capping {
  readonly cap: string;
  readonly program: string;
}

const SUCCESS = 0;
const FAILED = 1;
const START = 0;
const KIBI = 1024;
const LAST = 1;
const NO_PASSES = 0;
const PASSES = 5;
const UNITS = "KMGT";
const OOM_KILL = "oom-kill";
const MANAGER = ["org.freedesktop.systemd1", "/org/freedesktop/systemd1", "org.freedesktop.systemd1.Manager"] as const;

const uncappedSessions: SessionMemory = {
  cap: () => Effect.succeedNone,
  wasStopped: () => Effect.succeed(false),
};

function bytesOf(cap: string): string {
  const unit = Str.indexOf(Str.takeRight(cap, LAST))(UNITS);
  return Option.match(unit, {
    onNone: () => cap,
    onSome: (power) => {
      const count = Number(Str.slice(START, -LAST)(cap));
      return String(count * KIBI ** (power + LAST));
    },
  });
}

function unitOf(pid: number): string {
  return `cookout-session-${String(pid)}.scope`;
}

interface Finished {
  readonly exitCode: number;
  readonly output: string;
}

function ran(program: string, args: readonly string[]): Effect.Effect<Finished, never, Needs> {
  return Effect.scoped(
    Effect.gen(function* runSystemdTool() {
      const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
      const handle = yield* spawner.spawn(ChildProcess.make(program, args, { extendEnv: true }));
      const output = yield* Stream.mkString(Stream.decodeText(handle.all));
      const exitCode = yield* handle.exitCode;
      return { exitCode, output };
    }),
  ).pipe(Effect.orElseSucceed(() => ({ exitCode: FAILED, output: `${program} couldn't start` })));
}

type CallSystemd = (method: readonly string[]) => Effect.Effect<Option.Option<string>, never, Needs>;

function calling(busctl: string): CallSystemd {
  return (method) =>
    Effect.map(ran(busctl, ["--user", "call", ...MANAGER, ...method]), ({ exitCode, output }) =>
      Option.liftPredicate(`busctl exited ${String(exitCode)}: ${Str.trim(output)}`, () => exitCode !== SUCCESS),
    );
}

function startScope(cap: string, pid: number): readonly string[] {
  const properties = [
    ["Delegate", "b", "true"],
    ["PIDs", "au", "1", String(pid)],
    ["MemoryMax", "t", bytesOf(cap)],
    ["MemorySwapMax", "t", "0"],
    ["OOMPolicy", "s", "kill"],
  ];
  const count = String(properties.length);
  return ["StartTransientUnit", "ssa(sv)a(sa(sv))", unitOf(pid), "fail", count, ...Arr.flatten(properties), "0"];
}

function keyOf({ pid, startTick }: FoundProcess): string {
  return `${pid}@${startTick}`;
}

interface Moving {
  readonly call: CallSystemd;
  readonly pid: number;
  readonly session: FoundProcess;
}

function movedInto({ call, pid }: Moving) {
  return (found: FoundProcess): Effect.Effect<Option.Option<string>, never, Needs> =>
    Effect.gen(function* moveUnlessGone() {
      const there = yield* isStillThere(found);
      if (!there) {
        return Option.none();
      }
      return yield* call(["AttachProcessesToUnit", "ssau", unitOf(pid), "", "1", found.pid]);
    });
}

interface Tried {
  readonly key: string;
  readonly refused: Option.Option<string>;
}

interface Pass {
  readonly left: number;
  readonly moved: ReadonlySet<string>;
  readonly refused: Option.Option<string>;
}

function tryToMove(moving: Moving) {
  return (found: FoundProcess): Effect.Effect<Tried, never, Needs> =>
    Effect.map(movedInto(moving)(found), (refused) => ({ key: keyOf(found), refused }));
}

function afterPass({ left, moved }: Pass, tried: readonly Tried[]): Pass {
  const now = Arr.filter(tried, ({ refused }) => Option.isNone(refused));
  const reasons = Arr.getSomes(Arr.map(tried, ({ refused }) => refused));
  return {
    left: left - LAST,
    moved: new Set([...moved, ...Arr.map(now, ({ key }) => key)]),
    refused: Arr.last(reasons),
  };
}

function moveTree(moving: Moving, pass: Pass): Effect.Effect<Option.Option<string>, never, Needs> {
  return Effect.gen(function* moveWhatIsOutside() {
    const tree = yield* treeOf(moving.session.pid);
    const outside = Arr.filter(
      tree,
      (found) => found.cgroup === moving.session.cgroup && !pass.moved.has(keyOf(found)),
    );
    if (!Arr.isReadonlyArrayNonEmpty(outside)) {
      return Option.none();
    }
    if (pass.left === NO_PASSES) {
      return pass.refused;
    }
    const tried = yield* Effect.forEach(outside, tryToMove(moving), { concurrency: 1 });
    return yield* moveTree(moving, afterPass(pass, tried));
  });
}

function scopeStarted(moving: Moving, cap: string): Effect.Effect<Option.Option<Uncapped>, never, Needs> {
  return Effect.gen(function* startThenMoveTheRest() {
    const refused = yield* moving.call(startScope(cap, moving.pid));
    if (Option.isSome(refused)) {
      return Option.some({ reason: refused.value, worthAnotherTry: true });
    }
    const outside = yield* moveTree(moving, { left: PASSES, moved: new Set(), refused: Option.none() });
    return Option.map(outside, (reason) => ({
      reason: `not every process of the session could be moved: ${reason}`,
      worthAnotherTry: false,
    }));
  });
}

function capWith(call: CallSystemd, cap: string): SessionMemory["cap"] {
  return (pid) =>
    Effect.gen(function* moveIntoCappedScope() {
      const session = yield* processAt(String(pid));
      if (Option.isNone(session)) {
        return Option.some({ reason: `the session's process ${String(pid)} has ended`, worthAnotherTry: true });
      }
      if (Str.includes(unitOf(pid))(session.value.cgroup)) {
        return Option.none();
      }
      return yield* scopeStarted({ call, pid, session: session.value }, cap);
    });
}

function cappingSessions({ cap, program }: Capping): Effect.Effect<SessionMemory, never, Path.Path> {
  return Effect.map(Path.Path, (path) => {
    const folder = path.dirname(program);
    const systemctl = path.join(folder, "systemctl");
    return {
      cap: capWith(calling(path.join(folder, "busctl")), cap),
      wasStopped: (pid) =>
        Effect.gen(function* readScopeResult() {
          const { output } = yield* ran(systemctl, ["--user", "show", unitOf(pid), "-p", "Result", "--value"]);
          const stopped = Str.trim(output) === OOM_KILL;
          yield* Effect.when(ran(systemctl, ["--user", "reset-failed", unitOf(pid)]), Effect.succeed(stopped));
          return stopped;
        }),
    };
  });
}

export { type SessionMemory, cappingSessions, uncappedSessions };
