import { Effect, FileSystem, Path, Record, Schema } from "effect";
import type { FakeClaude } from "./fake-claude.ts";
import type { RunnerHost } from "./service-host.ts";
import type { Scope } from "effect";

type Files = FileSystem.FileSystem | Path.Path;

const MACHINE = "5e55101f";
const NOW_NAMESPACE = "pid:[4026532215]";
const BEFORE_NAMESPACE = "pid:[4026531111]";
const BOOTED_AT = 1_700_000_000;
const HOUR = 3600;
const NO_TIME = 0;
const BEFORE_BOOT = BOOTED_AT - HOUR;
const SINCE_BOOT = BOOTED_AT + HOUR;
const NO_SUCH_PID = 2_147_483_647;
const pidDomains = {
  earlier: `linux:${MACHINE}:${BEFORE_NAMESPACE}`,
  otherMachine: `linux:0ddba11:${BEFORE_NAMESPACE}`,
  own: `linux:${MACHINE}:${NOW_NAMESPACE}`,
};
const encodeJson = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

interface Booting {
  readonly clockMovedOn?: number;
  readonly processOf?: Readonly<Record<string, number>>;
}

interface LeftSession {
  readonly claude: FakeClaude;
  readonly named?: Readonly<Record<string, string>>;
  readonly pid?: number;
  readonly updated?: number;
}

function hostIn(folder: string): Effect.Effect<RunnerHost, never, Path.Path> {
  return Effect.map(Path.Path, (path) => ({
    boot: {
      deviceFile: path.join(folder, "null"),
      kernelStat: path.join(folder, "stat"),
      machine: path.join(folder, "machine-id"),
    },
    cookout: [],
    osRelease: "",
    platform: "linux",
    processes: path.join(folder, "processes"),
    uid: 501,
    wslConf: "",
  }));
}

function writeProcesses(
  folder: string,
  processOf: Readonly<Record<string, number>>,
): Effect.Effect<void, never, Files> {
  function writeStatus([pid, owner]: readonly [string, number]): Effect.Effect<void, never, Files> {
    return Effect.gen(function* writeStatusFile() {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      yield* fs.makeDirectory(path.join(folder, pid), { recursive: true });
      const text = `Name:\tclaude\nTgid:\t${String(owner)}\nPid:\t${pid}\n`;
      yield* fs.writeFileString(path.join(folder, pid, "status"), text);
    }).pipe(Effect.orDie);
  }
  return Effect.forEach(Record.toEntries(processOf), writeStatus, { concurrency: 1, discard: true });
}

function bootedHost({
  clockMovedOn = NO_TIME,
  processOf = {},
}: Booting): Effect.Effect<RunnerHost, never, Files | Scope.Scope> {
  return Effect.gen(function* writeBootFiles() {
    const fs = yield* FileSystem.FileSystem;
    const folder = yield* fs.makeTempDirectoryScoped({ prefix: "boot-" });
    const host = yield* hostIn(folder);
    const { deviceFile, kernelStat, machine } = host.boot;
    yield* Effect.andThen(fs.writeFileString(deviceFile, ""), fs.utimes(deviceFile, BOOTED_AT, BOOTED_AT));
    yield* fs.writeFileString(machine, `${MACHINE}\n`);
    yield* fs.writeFileString(kernelStat, `cpu 1 2 3\nbtime ${String(BOOTED_AT + clockMovedOn)}\nprocesses 9\n`);
    yield* writeProcesses(host.processes, processOf);
    return host;
  }).pipe(Effect.orDie);
}

const hostWithNoProc: Effect.Effect<RunnerHost, never, Path.Path> = hostIn("/no-such-folder");

function leaveSession({
  claude,
  named = {},
  pid = NO_SUCH_PID,
  updated = BEFORE_BOOT,
}: LeftSession): Effect.Effect<string, never, Files> {
  return Effect.gen(function* writeLeftSession() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const file = path.join(claude.folder, "sessions", `${String(pid)}.json`);
    const session = { kind: "interactive", pid, promptedAt: 1, sessionId: "session-brigid", status: "idle", ...named };
    const text = yield* encodeJson(session);
    yield* fs.writeFileString(file, text);
    yield* fs.utimes(file, updated, updated);
    return file;
  }).pipe(Effect.orDie);
}

export { type LeftSession, HOUR, SINCE_BOOT, bootedHost, hostIn, hostWithNoProc, leaveSession, pidDomains };
