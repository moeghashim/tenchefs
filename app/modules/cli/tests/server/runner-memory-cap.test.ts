import { Array as Arr, Effect, String as Str } from "effect";
import {
  allocatingWakeCommand,
  commandLineServices,
  eventsOfKind,
  fakeSystemdRun,
  mention,
  redeliverOn,
  repliesTo,
  runnerEventsIn,
  stubSystemdRun,
  testCookout,
  untilRunnerEvents,
  wakingAgentsWith,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { SystemdRunStub } from "../../../testing/server.ts";

const BRIGID = "brigid";
const CORMAC = "cormac";
const SMALL_CAP = "200M";
const PAST_THE_CAP = 536_870_912;
const KILLED = 137;
const SUCCESS = 0;
const TWO = 2;
const THREE = 3;
const SECOND = 1;
const EXECUTABLE = 0o755;
const NOT_EXECUTABLE = 0o644;
const SOME_TIME: unknown = expect.stringMatching(/^\d{4}-\d\d-\d\dT/u);
const CAPPED = { args: ["--wake-run-memory", SMALL_CAP] };
const SMALL_SCOPE = "--user --scope --quiet -p MemoryMax=200M -p MemorySwapMax=0 -p OOMPolicy=kill";
const UNDER_THE_CAP = /^--user --scope --quiet -p MemoryMax=8G -p MemorySwapMax=0 -p OOMPolicy=kill -- \S+/u;

it.effect("a wake run past its memory cap is stopped with reason memory-cap, and other agents' runs go on", () =>
  Effect.gen(function* stoppedAtTheCap() {
    const systemd = yield* fakeSystemdRun;
    const { on } = yield* wakingAgentsWith({
      ...CAPPED,
      agents: [{ command: allocatingWakeCommand(PAST_THE_CAP), name: BRIGID }, { name: CORMAC }],
      env: { PATH: systemd.bin },
    });
    const grown = yield* mention({ ada: on.ada, text: "@brigid grow past the cap" });
    const other = yield* mention({ ada: on.ada, text: "@cormac still here?" });
    yield* untilRunnerEvents({ agent: BRIGID, on, type: "exit" });
    const events = yield* untilRunnerEvents({ agent: CORMAC, on, type: "exit" });
    const replies = yield* repliesTo({ ada: on.ada, id: grown });
    const [probe, ...runs] = yield* systemd.calls;

    expect({
      brigid: eventsOfKind({ agent: BRIGID, type: "exit" })(events),
      cormac: eventsOfKind({ agent: CORMAC, type: "exit" })(events),
      probe,
      replies,
      unscoped: Arr.filter(runs, (run) => !Str.startsWith(`${SMALL_SCOPE} -- /`)(run)),
    }).toMatchObject({
      brigid: [{ exitCode: KILLED, messages: [grown], reason: "memory-cap" }],
      cormac: [{ exitCode: SUCCESS, messages: [other] }],
      probe: `${SMALL_SCOPE} -- true`,
      replies: [
        expect.stringMatching(
          /^brigid: My wake run went past its 200M memory cap and was stopped\. This mention is undelivered: run `cookout runner redeliver` on .+ once it's fixed\.$/u,
        ),
      ],
      unscoped: [],
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a mention whose run its memory cap stopped gets no other run until runner redeliver", () =>
  Effect.gen(function* waitsForRedeliver() {
    const systemd = yield* fakeSystemdRun;
    const { on } = yield* wakingAgentsWith({
      ...CAPPED,
      agents: [{ command: allocatingWakeCommand(PAST_THE_CAP), name: BRIGID }],
      env: { PATH: systemd.bin },
    });
    const grown = yield* mention({ ada: on.ada, text: "@brigid grow past the cap" });
    yield* untilRunnerEvents({ agent: BRIGID, on, type: "exit" });
    const again = yield* mention({ ada: on.ada, text: "@brigid grow again" });
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on, type: "exit" });
    const redelivered = yield* redeliverOn({ on });
    const events = yield* untilRunnerEvents({ agent: BRIGID, count: THREE, on, type: "wake-run-start" });

    expect({
      redelivered: redelivered.lines,
      runs: Arr.map(eventsOfKind({ agent: BRIGID, type: "wake-run-start" })(events), ({ messages }) => messages),
    }).toStrictEqual({
      redelivered: [{ agent: BRIGID, redelivered: TWO }],
      runs: [[grown], [again], [grown, again]],
    });
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a wake run under its memory cap, 8G by default, runs and exits as it would uncapped", () =>
  Effect.gen(function* underTheCap() {
    const systemd = yield* fakeSystemdRun;
    const { on } = yield* wakingAgentsWith({ agents: [{ name: BRIGID }], env: { PATH: systemd.bin } });
    const asked = yield* mention({ ada: on.ada, text: "@brigid hello" });
    const events = yield* untilRunnerEvents({ agent: BRIGID, on, type: "exit" });
    const calls = yield* systemd.calls;

    expect(eventsOfKind({ agent: BRIGID, type: "exit" })(events)).toStrictEqual([
      { agent: BRIGID, at: SOME_TIME, exitCode: SUCCESS, messages: [asked], type: "exit" },
    ]);
    expect(eventsOfKind({ agent: BRIGID, type: "wake-run-memory-uncapped" })(events)).toStrictEqual([]);
    expect(calls).toHaveLength(TWO);
    expect(calls[SECOND]).toMatch(UNDER_THE_CAP);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("without systemd-run the runner logs wake-run-memory-uncapped once and runs each wake command uncapped", () =>
  Effect.gen(function* uncapped() {
    const { on } = yield* wakingAgentsWith({ agents: [{ name: BRIGID, settings: { ack: false } }] });
    const asked = yield* mention({ ada: on.ada, text: "@brigid hello" });
    yield* untilRunnerEvents({ agent: BRIGID, count: TWO, on, type: "exit" });
    const events = yield* runnerEventsIn(on);

    expect(eventsOfKind({ agent: BRIGID, type: "wake-run-memory-uncapped" })(events)).toStrictEqual([
      { agent: BRIGID, at: SOME_TIME, reason: "systemd-run isn't on PATH", type: "wake-run-memory-uncapped" },
    ]);
    expect(eventsOfKind({ agent: BRIGID, type: "exit" })(events)).toMatchObject([
      { exitCode: SUCCESS, messages: [asked] },
      { exitCode: SUCCESS, messages: [asked] },
    ]);
  }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect.each([
  {
    reason: "systemd-run --user exited 1: no systemd user session to cap runs in",
    stub: { mode: EXECUTABLE, script: "#!/bin/sh\nexit 1\n" },
  },
  { reason: "systemd-run couldn't start", stub: { mode: NOT_EXECUTABLE, script: "" } },
])(
  "a systemd-run that can't cap a run is logged as $reason, and the run goes on uncapped",
  ({ reason, stub }: { readonly reason: string; readonly stub: SystemdRunStub }) =>
    Effect.gen(function* unusableSystemdRun() {
      const systemd = yield* stubSystemdRun(stub);
      const { on } = yield* wakingAgentsWith({ agents: [{ name: BRIGID }], env: { PATH: systemd.bin } });
      const asked = yield* mention({ ada: on.ada, text: "@brigid hello" });
      const events = yield* untilRunnerEvents({ agent: BRIGID, on, type: "exit" });

      expect({
        exits: eventsOfKind({ agent: BRIGID, type: "exit" })(events),
        uncapped: eventsOfKind({ agent: BRIGID, type: "wake-run-memory-uncapped" })(events),
      }).toMatchObject({ exits: [{ exitCode: SUCCESS, messages: [asked] }], uncapped: [{ reason }] });
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
