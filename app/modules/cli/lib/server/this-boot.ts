import { Array as Arr, DateTime, Effect, FileSystem, Option, String as Str } from "effect";
import { RunnerHost } from "./host.ts";

interface Written {
  readonly file: string;
  readonly pidDomain: Option.Option<string>;
}

interface PidDomains {
  readonly machine: string;
  readonly own: string;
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

const pidDomains: Effect.Effect<Option.Option<PidDomains>, never, FileSystem.FileSystem> = Effect.gen(
  function* findPidDomains() {
    const fs = yield* FileSystem.FileSystem;
    const { boot } = yield* RunnerHost;
    const id = yield* Effect.option(Effect.map(fs.readFileString(boot.machine), Str.trim));
    const namespace = yield* Effect.option(fs.readLink(boot.pidNamespace));
    return Option.zipWith(Option.filter(id, Str.isNonEmpty), namespace, (known, inode) => {
      const machine = `linux:${known}:`;
      return { machine, own: `${machine}${inode}` };
    });
  },
);

function isFromAnotherNamespaceHere(domain: string) {
  return ({ machine, own }: PidDomains): boolean => Str.startsWith(machine)(domain) && domain !== own;
}

function isFromEarlierBoot({ file, pidDomain }: Written): Effect.Effect<boolean, never, FileSystem.FileSystem> {
  return Effect.gen(function* judgeFile() {
    const domains = yield* pidDomains;
    if (!Option.exists(pidDomain, (domain) => Option.exists(domains, isFromAnotherNamespaceHere(domain)))) {
      return false;
    }
    const written = yield* updatedAt(file);
    const booted = yield* bootedAt;
    return Option.exists(written, (at) => Option.exists(booted, (since) => at < since));
  });
}

export { isFromEarlierBoot };
