import { Array as Arr, DateTime, Effect, FileSystem, Option, String as Str } from "effect";
import { RunnerHost } from "./host.ts";

interface Written {
  readonly file: string;
  readonly pidDomain: Option.Option<string>;
}

const MILLIS = 1000;
const SECONDS = 1;
const BOOT_TIME = /^btime (?<seconds>\d+)$/mu;

function updatedAt(file: string): Effect.Effect<Option.Option<number>, never, FileSystem.FileSystem> {
  return Effect.gen(function* readUpdateTime() {
    const fs = yield* FileSystem.FileSystem;
    const info = yield* Effect.option(fs.stat(file));
    return Option.map(
      Option.flatMap(info, ({ mtime }) => mtime),
      (time) => DateTime.toEpochMillis(DateTime.fromDateUnsafe(time)),
    );
  });
}

const kernelBootTime: Effect.Effect<Option.Option<number>, never, FileSystem.FileSystem> = Effect.gen(
  function* readKernelBootTime() {
    const fs = yield* FileSystem.FileSystem;
    const { boot } = yield* RunnerHost;
    const text = yield* Effect.orElseSucceed(fs.readFileString(boot.kernelStat), () => "");
    const seconds = Option.flatMap(Str.match(BOOT_TIME)(text), Arr.get(SECONDS));
    return Option.map(seconds, (since) => Number(since) * MILLIS);
  },
);

const bootedAt: Effect.Effect<Option.Option<number>, never, FileSystem.FileSystem> = Effect.gen(
  function* earliestBootTime() {
    const { boot } = yield* RunnerHost;
    const movesWithTheClock = yield* kernelBootTime;
    const madeAtBoot = yield* updatedAt(boot.deviceFile);
    return Option.zipWith(movesWithTheClock, madeAtBoot, Math.min);
  },
);

const pidDomainsHere: Effect.Effect<Option.Option<string>, never, FileSystem.FileSystem> = Effect.gen(
  function* findPidDomainsHere() {
    const fs = yield* FileSystem.FileSystem;
    const { boot } = yield* RunnerHost;
    const id = yield* Effect.option(Effect.map(fs.readFileString(boot.machine), Str.trim));
    return Option.map(Option.filter(id, Str.isNonEmpty), (known) => `linux:${known}:`);
  },
);

function isFromEarlierBoot({ file, pidDomain }: Written): Effect.Effect<boolean, never, FileSystem.FileSystem> {
  return Effect.gen(function* judgeFile() {
    const here = yield* pidDomainsHere;
    if (!Option.exists(pidDomain, (domain) => Option.exists(here, (prefix) => Str.startsWith(prefix)(domain)))) {
      return false;
    }
    const written = yield* updatedAt(file);
    const booted = yield* bootedAt;
    return Option.exists(written, (at) => Option.exists(booted, (since) => at < since));
  });
}

export { isFromEarlierBoot };
