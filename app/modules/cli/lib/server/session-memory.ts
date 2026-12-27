import { Array as Arr, Effect, FileSystem, Function, Option, Path, String as Str, Stream } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

interface SessionMemory {
  readonly cap: (pid: number) => Effect.Effect<Option.Option<string>, never, Needs>;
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
const UNITS = "KMGT";
const OOM_KILL = "oom-kill";
const MANAGER = [
  "org.freedesktop.systemd1",
  "/org/freedesktop/systemd1",
  "org.freedesktop.systemd1.Manager",
  "StartTransientUnit",
  "ssa(sv)a(sa(sv))",
] as const;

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

function wordsIn(text: string): readonly string[] {
  return Arr.filter(Str.split(/\s+/u)(text), Str.isNonEmpty);
}

function treeOf(pid: string): Effect.Effect<readonly string[], never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* findDescendants() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const tasks = path.join("/proc", pid, "task");
    const threads = yield* Effect.orElseSucceed(fs.readDirectory(tasks), Arr.empty);
    function childrenOf(thread: string): Effect.Effect<readonly string[]> {
      const file = path.join(tasks, thread, "children");
      const text = Effect.orElseSucceed(fs.readFileString(file), Function.constant(""));
      return Effect.map(text, wordsIn);
    }
    const children = yield* Effect.forEach(threads, childrenOf, { concurrency: 1 });
    const below = yield* Effect.forEach(Arr.flatten(children), treeOf, { concurrency: 1 });
    return [pid, ...Arr.flatten(below)];
  });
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

function cappingSessions({ cap, program }: Capping): Effect.Effect<SessionMemory, never, Path.Path> {
  return Effect.map(Path.Path, (path) => {
    const folder = path.dirname(program);
    const systemctl = path.join(folder, "systemctl");
    return {
      cap: (pid) =>
        Effect.gen(function* moveIntoCappedScope() {
          const pids = yield* treeOf(String(pid));
          const properties = [
            ["PIDs", "au", String(pids.length), ...pids],
            ["MemoryMax", "t", bytesOf(cap)],
            ["MemorySwapMax", "t", "0"],
            ["OOMPolicy", "s", "kill"],
          ];
          const { exitCode, output } = yield* ran(path.join(folder, "busctl"), [
            "--user",
            "call",
            ...MANAGER,
            unitOf(pid),
            "fail",
            String(properties.length),
            ...Arr.flatten(properties),
            "0",
          ]);
          return Option.liftPredicate(
            `busctl exited ${String(exitCode)}: ${Str.trim(output)}`,
            () => exitCode !== SUCCESS,
          );
        }),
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
