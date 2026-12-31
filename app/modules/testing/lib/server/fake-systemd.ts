import { Array as Arr, Effect, FileSystem, Path, Schedule, String as Str } from "effect";
import type { RunnerHost } from "./service-host.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import { hostIn } from "./earlier-boot.ts";
import { stubSystemdRun } from "./memory-cap.ts";

type Files = FileSystem.FileSystem | Path.Path;

const EXECUTABLE = 0o755;
const POLL = Schedule.spaced("20 millis");
const FIELDS_BEFORE_START = 18;
const PASS_THROUGH = '#!/bin/sh\nwhile [ "$1" != "--" ]; do shift; done\nshift\nexec "$@"\n';
const LOG_CALL = String.raw`#!/bin/sh
bin=$(dirname "$0")
echo "$*" >> "$bin/calls.log"
session=$(echo "$*" | sed 's/.*cookout-session-\([0-9]*\)\.scope.*/\1/')
case "$*" in
  *StartTransientUnit*) method=start; pids=$(echo "$*" | sed 's/.* PIDs au [0-9]* \([0-9 ]*\) [A-Z].*/\1/') ;;
  *) method=attach; for pids; do :; done ;;
esac
`;

const busctlThat = {
  acceptsAll: "exit 0",
  failsUntil: (file: string): string => `[ -e "$bin/${file}" ] && exit 0; echo no bus; exit 1`,
  losesHelpers: String.raw`
helpers=$(cat /proc/$session/task/*/children)
set -- $helpers
if [ $# -gt 1 ] && [ "$pids" != "$session" -o "$method" = start ]; then
  kill "$1"
  while kill -0 "$1" 2>/dev/null; do sleep 0.01; done
fi
for pid in $pids; do
  if ! kill -0 "$pid" 2>/dev/null; then
    echo "Call failed: Failed to set unit properties: No such process"
    exit 1
  fi
done
`,
  refuses: "echo no bus; exit 1",
  refusesHelpers: '[ "$pids" = "$session" ] || { echo not yours; exit 1; }',
  takesOnly: (session: number): string => `
[ "$session" = ${String(session)} ] && exit 0
while kill -0 "$session" 2>/dev/null; do sleep 0.01; done
echo no such process
exit 1
`,
};

interface FakeSystemd {
  readonly allow: (file: string) => Effect.Effect<void>;
  readonly bin: string;
  readonly called: Effect.Effect<void>;
  readonly calls: Effect.Effect<readonly string[]>;
}

function fakeSystemd(busctl: string): Effect.Effect<FakeSystemd, never, Files | Scope.Scope> {
  return Effect.gen(function* stubSystemdTools() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { bin } = yield* stubSystemdRun({ mode: EXECUTABLE, script: PASS_THROUGH });
    const log = path.join(bin, "calls.log");
    yield* fs.writeFileString(path.join(bin, "busctl"), `${LOG_CALL}${busctl}\n`, { mode: EXECUTABLE });
    yield* fs.writeFileString(path.join(bin, "systemctl"), "#!/bin/sh\necho oom-kill\n", { mode: EXECUTABLE });
    const called = Effect.repeat(Effect.orDie(fs.exists(log)), { schedule: POLL, until: (exists) => exists });
    const text = Effect.orElseSucceed(fs.readFileString(log), () => "");
    return {
      allow: (file: string) => Effect.orDie(fs.writeFileString(path.join(bin, file), "")),
      bin,
      called: TestClock.withLive(Effect.asVoid(called)),
      calls: Effect.map(text, (lines) => Arr.filter(Str.split("\n")(lines), Str.isNonEmpty)),
    };
  }).pipe(Effect.orDie);
}

interface FakeProcess {
  readonly cgroup: string;
  readonly children?: string;
  readonly pid: number;
}

interface FakeProcesses {
  readonly add: (added: FakeProcess) => Effect.Effect<void>;
  readonly folder: string;
  readonly runnerHost: RunnerHost;
}

function statOf(startedAt: number): string {
  return `1 (a (name)) S ${Str.repeat(FIELDS_BEFORE_START)("0 ")}${String(startedAt)} 0`;
}

const fakeProcesses: Effect.Effect<FakeProcesses, never, Files | Scope.Scope> = Effect.gen(
  function* makeFakeProcesses() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const root = yield* fs.makeTempDirectoryScoped({ prefix: "proc-" });
    const runnerHost = yield* hostIn(root);
    const folder = runnerHost.processes;
    function add({ cgroup, children = "", pid }: FakeProcess): Effect.Effect<void> {
      const own = path.join(folder, String(pid));
      const thread = path.join(own, "task", String(pid));
      return Effect.gen(function* writeProcess() {
        yield* fs.makeDirectory(thread, { recursive: true });
        yield* fs.writeFileString(path.join(thread, "children"), children);
        yield* fs.writeFileString(path.join(own, "cgroup"), `0::${cgroup}\n`);
        yield* fs.writeFileString(path.join(own, "stat"), statOf(pid));
      }).pipe(Effect.orDie);
    }
    return { add, folder, runnerHost };
  },
).pipe(Effect.orDie);

export { type FakeSystemd, busctlThat, fakeProcesses, fakeSystemd, statOf };
