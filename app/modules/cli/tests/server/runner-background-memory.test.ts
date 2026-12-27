import { Effect, FileSystem, Path, Schedule, String as Str } from "effect";
import {
  backgroundAgent,
  commandLineServices,
  mention,
  runCookout,
  stubSystemdRun,
  testCookout,
  turnTaken,
  untilEvents,
  whilePassingTime,
  wokenOnce,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { CommandLineNeeds } from "../../../testing/server.ts";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";

type Needs = CommandLineNeeds | Scope.Scope;

const FAILED = 1;
const KILLED = 137;
const EXECUTABLE = 0o755;
const SUCCESS = 0;
const TWO = 2;
const SEEN = TestClock.withLive(Effect.sleep("200 millis"));
const POLL = Schedule.spaced("20 millis");
const PASS_THROUGH = '#!/bin/sh\nwhile [ "$1" != "--" ]; do shift; done\nshift\nexec "$@"\n';

interface Systemd {
  readonly bin: string;
  readonly called: Effect.Effect<void>;
  readonly calls: Effect.Effect<string>;
}

function systemdWith(busctlExit: number): Effect.Effect<Systemd, never, Needs> {
  return Effect.gen(function* stubSystemdTools() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const { bin } = yield* stubSystemdRun({ mode: EXECUTABLE, script: PASS_THROUGH });
    const log = path.join(bin, "calls.log");
    const busctl = `#!/bin/sh\necho "$*" >> ${log}\necho no bus\nexit ${String(busctlExit)}\n`;
    const systemctl = "#!/bin/sh\necho oom-kill\n";
    yield* fs.writeFileString(path.join(bin, "busctl"), busctl, { mode: EXECUTABLE });
    yield* fs.writeFileString(path.join(bin, "systemctl"), systemctl, { mode: EXECUTABLE });
    const called = Effect.repeat(Effect.orDie(fs.exists(log)), { schedule: POLL, until: (exists) => exists });
    return { bin, called: TestClock.withLive(Effect.asVoid(called)), calls: Effect.orDie(fs.readFileString(log)) };
  }).pipe(Effect.orDie);
}

it.effect("the memory cap goes on the session itself, and a session it stops mid-turn is a memory-cap failure", () =>
  Effect.gen(function* cappedSession() {
    const systemd = yield* systemdWith(SUCCESS);
    const live = yield* backgroundAgent({ env: { COOKOUT_WAKE_RUN_MEMORY: "200M", PATH: systemd.bin } });
    const id = yield* mention({ ada: live.on.ada, text: "@brigid grow past the cap" });
    const { pid = SUCCESS } = yield* live.claude.until("turn");
    yield* whilePassingTime(systemd.called);
    yield* live.claude.kill(pid);
    const exits = yield* untilEvents({ live, type: "exit" });
    const calls = yield* systemd.calls;

    expect(exits).toMatchObject([{ exitCode: KILLED, messages: [id], reason: "memory-cap" }]);
    expect(Str.trim(calls)).toMatch(
      new RegExp(
        `cookout-session-${String(pid)}\\.scope fail 4 PIDs au \\d+ ${String(pid)}.* ` +
          "MemoryMax t 209715200 MemorySwapMax t 0 OOMPolicy s kill 0$",
        "u",
      ),
    );
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session goes on uncapped when busctl can't start, and the log says so", () =>
  Effect.gen(function* noBusctl() {
    const { bin } = yield* stubSystemdRun({ mode: EXECUTABLE, script: PASS_THROUGH });
    const live = yield* backgroundAgent({ env: { PATH: bin } });
    const id = yield* wokenOnce(live);
    const uncapped = yield* untilEvents({ live, type: "wake-run-memory-uncapped" });

    expect(uncapped).toMatchObject([{ messages: [id], reason: `busctl exited 1: ${bin}/busctl couldn't start` }]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session systemd won't cap goes on uncapped, and the log says why", () =>
  Effect.gen(function* uncappedSession() {
    const systemd = yield* systemdWith(FAILED);
    const live = yield* backgroundAgent({ env: { COOKOUT_WAKE_RUN_MEMORY: "1048576", PATH: systemd.bin } });
    const id = yield* wokenOnce(live);
    const uncapped = yield* untilEvents({ live, type: "wake-run-memory-uncapped" });
    const calls = yield* systemd.calls;

    expect(uncapped).toMatchObject([{ messages: [id], reason: "busctl exited 1: no bus" }]);
    expect(calls).toContain("MemoryMax t 1048576 ");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a session that is up but hasn't taken its prompt yet keeps its wake run going", () =>
  Effect.gen(function* notStartedYet() {
    const systemd = yield* systemdWith(SUCCESS);
    const live = yield* backgroundAgent({ env: { PATH: systemd.bin } });
    yield* live.claude.mark("slow");
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    yield* whilePassingTime(systemd.called);
    const { stdout } = yield* runCookout({
      args: ["runner", "status"],
      env: { COOKOUT_STATE_DIR: live.on.folder },
    });
    yield* live.claude.mark("prompt");
    yield* turnTaken({ id, live });

    expect(stdout).toContain("running a wake run");
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("an uncapped session that dies mid-turn ends its wake run, and its unread mention starts it again", () =>
  Effect.gen(function* diedUncapped() {
    const live = yield* backgroundAgent({});
    const id = yield* mention({ ada: live.on.ada, text: "@brigid hello" });
    const { pid = SUCCESS } = yield* live.claude.until("turn");
    yield* whilePassingTime(SEEN);
    yield* live.claude.kill(pid);
    const exits = yield* untilEvents({ live, type: "exit" });
    const again = yield* whilePassingTime(live.claude.until("start", TWO));

    expect(exits).toMatchObject([{ exitCode: SUCCESS, messages: [id] }]);
    expect(again.prompt).toContain(`"id":${String(id)},`);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
