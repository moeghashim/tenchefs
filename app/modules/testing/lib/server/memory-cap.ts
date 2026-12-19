import { Array as Arr, Effect, FileSystem, Path, String as Str } from "effect";
import type { Scope } from "effect";

const FAKE_SYSTEMD_RUN = String.raw`#!/bin/sh
printf '%s\n' "$*" >> "$(dirname "$0")/../systemd-run.log"
cap=
while [ $# -gt 0 ]; do
  case "$1" in
    --) shift; break ;;
    MemoryMax=*) cap="${"$"}{1#MemoryMax=}" ;;
  esac
  shift
done
case "$cap" in
  *K) limit="${"$"}{cap%K}" ;;
  *M) limit=$(( ${"$"}{cap%M} * 1024 )) ;;
  *G) limit=$(( ${"$"}{cap%G} * 1024 * 1024 )) ;;
  *) limit=$(( cap / 1024 )) ;;
esac
exec 3<&0
"$@" 0<&3 3<&- &
pid=$!
while state=$(grep '^State:' "/proc/$pid/status" 2>/dev/null) && [ "${"$"}{state#*Z}" = "$state" ]; do
  rss=$(awk '/^VmRSS:/ { print $2 }' "/proc/$pid/status" 2>/dev/null)
  if [ "${"$"}{rss:-0}" -gt "$limit" ]; then
    kill -9 "$pid"
    wait "$pid"
    kill -9 $$
  fi
  sleep 0.02
done
wait "$pid"
`;

const EXECUTABLE = 0o755;

function callsIn(fs: FileSystem.FileSystem, log: string): Effect.Effect<readonly string[]> {
  return Effect.map(
    Effect.orElseSucceed(fs.readFileString(log), () => ""),
    (text) => Arr.filter(Str.split("\n")(text), Str.isNonEmpty),
  );
}

interface FakeSystemdRun {
  readonly bin: string;
  readonly calls: Effect.Effect<readonly string[]>;
}

interface SystemdRunStub {
  readonly mode: number;
  readonly script: string;
}

function stubSystemdRun({
  mode,
  script,
}: SystemdRunStub): Effect.Effect<FakeSystemdRun, never, FileSystem.FileSystem | Path.Path | Scope.Scope> {
  return Effect.gen(function* writeStubSystemdRun() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const folder = yield* Effect.orDie(fs.makeTempDirectoryScoped());
    const bin = path.join(folder, "bin");
    const program = path.join(bin, "systemd-run");
    yield* Effect.orDie(fs.makeDirectory(bin, { recursive: true }));
    yield* Effect.orDie(fs.writeFileString(program, script));
    yield* Effect.orDie(fs.chmod(program, mode));
    return { bin, calls: callsIn(fs, path.join(folder, "systemd-run.log")) };
  });
}

const fakeSystemdRun = stubSystemdRun({ mode: EXECUTABLE, script: FAKE_SYSTEMD_RUN });

function allocatingWakeCommand(bytes: number): readonly string[] {
  const script = `process.stdin.resume(); globalThis.held = Buffer.alloc(${String(bytes)}, 1); setInterval(() => {}, 1000);`;
  return [process.execPath, "-e", script];
}

export { type FakeSystemdRun, type SystemdRunStub, allocatingWakeCommand, fakeSystemdRun, stubSystemdRun };
