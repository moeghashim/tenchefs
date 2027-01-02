import { Array as Arr, Effect, FileSystem, Function, Option, Path, String as Str } from "effect";
import { RunnerHost } from "./host.ts";

type Files = FileSystem.FileSystem | Path.Path;

interface FoundProcess {
  readonly cgroup: string;
  readonly pid: string;
  readonly startTick: string;
}

const AFTER_NAME = /\)(?<fields>[^)]*)$/u;
const PROCESS_OF = /^Tgid:\s*(?<process>\d+)$/mu;
const FIELDS = 1;
const START_TICK = 19;
const ENDED = "Z";

function wordsIn(text: string): readonly string[] {
  return Arr.filter(Str.split(/\s+/u)(text), Str.isNonEmpty);
}

function textOf(...names: readonly string[]): Effect.Effect<string, never, Files> {
  return Effect.gen(function* readProcessFile() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { processes } = yield* RunnerHost;
    return yield* Effect.orElseSucceed(fs.readFileString(path.join(processes, ...names)), Function.constant(""));
  });
}

function processAt(pid: string): Effect.Effect<Option.Option<FoundProcess>, never, Files> {
  return Effect.gen(function* findProcess() {
    const stat = yield* textOf(pid, "stat");
    const cgroup = yield* textOf(pid, "cgroup");
    const fields = Option.map(Option.flatMap(Str.match(AFTER_NAME)(stat), Arr.get(FIELDS)), wordsIn);
    const running = Option.filter(
      fields,
      (words) => Option.getOrElse(Arr.head(words), Function.constant(ENDED)) !== ENDED,
    );
    return Option.map(Option.flatMap(running, Arr.get(START_TICK)), (startTick) => ({ cgroup, pid, startTick }));
  });
}

function isThread(pid: string): Effect.Effect<boolean, never, Files> {
  return Effect.map(textOf(pid, "status"), (status) =>
    Option.exists(Option.flatMap(Str.match(PROCESS_OF)(status), Arr.get(FIELDS)), (process) => process !== pid),
  );
}

function isStillThere({ pid, startTick }: FoundProcess): Effect.Effect<boolean, never, Files> {
  return Effect.map(
    processAt(pid),
    Option.exists((now) => now.startTick === startTick),
  );
}

function pidsUnder(pid: string): Effect.Effect<readonly string[], never, Files> {
  return Effect.gen(function* findDescendants() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { processes } = yield* RunnerHost;
    const threads = yield* Effect.orElseSucceed(fs.readDirectory(path.join(processes, pid, "task")), Arr.empty);
    const children = yield* Effect.forEach(
      threads,
      (thread) => Effect.map(textOf(pid, "task", thread, "children"), wordsIn),
      { concurrency: 1 },
    );
    const below = yield* Effect.forEach(Arr.flatten(children), pidsUnder, { concurrency: 1 });
    return [pid, ...Arr.flatten(below)];
  });
}

function treeOf(pid: string): Effect.Effect<readonly FoundProcess[], never, Files> {
  return Effect.flatMap(pidsUnder(pid), (pids) =>
    Effect.map(Effect.forEach(pids, processAt, { concurrency: 1 }), Arr.getSomes),
  );
}

export { type FoundProcess, isStillThere, isThread, processAt, treeOf };
