import { Array as Arr, Effect, FileSystem, Option } from "effect";
import { Command, Flag } from "effect/cli";
import type { Run, Stop } from "./runner-socket.ts";
import type { Service, ServiceVerb } from "./runner-service.ts";
import { runnerNotRunning, stopVia } from "./runner-socket.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ChildProcessSpawner } from "effect/process";
import type { Path } from "effect";
import { answered } from "./output.ts";
import { runSteps } from "./service-steps.ts";
import { service } from "./runner-service.ts";

type Needs = ChildProcessSpawner.ChildProcessSpawner | FileSystem.FileSystem | Path.Path;

type Outcome = "not_running" | "restarted" | "stopped";

interface Stopped {
  readonly now: boolean;
  readonly runner: Outcome;
  readonly runs: readonly Run[];
}

interface Asking {
  readonly now: boolean;
  readonly verb: ServiceVerb;
}

const installedService: Effect.Effect<Option.Option<Service>, never, FileSystem.FileSystem | Path.Path> = Effect.gen(
  function* findInstalled() {
    const fs = yield* FileSystem.FileSystem;
    const found = yield* service;
    const there = yield* fs.exists(found.file);
    return Option.liftPredicate(found, () => there);
  },
).pipe(Effect.orElseSucceed(Option.none));

function afterFor(verb: ServiceVerb, installed: boolean): Stop["after"] {
  if (installed) {
    return "hold";
  }
  if (verb === "restart") {
    return "restart";
  }
  return "exit";
}

function outcomeOf(verb: ServiceVerb): Outcome {
  if (verb === "restart") {
    return "restarted";
  }
  return "stopped";
}

function withoutService(
  { now, verb }: Asking,
  found: Option.Option<readonly Run[]>,
): Effect.Effect<Stopped, CallFailure> {
  return Option.match(found, {
    onNone: () => {
      if (verb === "restart") {
        return Effect.fail(runnerNotRunning);
      }
      return Effect.succeed({ now, runner: "not_running" as const, runs: [] });
    },
    onSome: (runs) => Effect.succeed({ now, runner: outcomeOf(verb), runs }),
  });
}

function stopOrRestart(asking: Asking): Effect.Effect<Stopped, CallFailure, Needs> {
  return Effect.gen(function* askAndStop() {
    const { now, verb } = asking;
    const installed = yield* installedService;
    const found = yield* stopVia({ after: afterFor(verb, Option.isSome(installed)), now });
    if (Option.isNone(installed)) {
      return yield* withoutService(asking, found);
    }
    yield* runSteps({ name: "runner", steps: installed.value.control[verb] });
    return { now, runner: outcomeOf(verb), runs: Option.getOrElse(found, Arr.empty) };
  });
}

interface Restarted {
  readonly runner: "not_running" | "restarted";
  readonly stoppedAtDeadline: readonly Run[];
  readonly waitedFor: readonly Run[];
}

const notRunning: Restarted = { runner: "not_running", stoppedAtDeadline: [], waitedFor: [] };

function restartedVia(
  installed: Option.Option<Service>,
  runs: Omit<Restarted, "runner">,
): Effect.Effect<Restarted, CallFailure, Needs> {
  return Effect.as(
    Option.match(installed, {
      onNone: () => Effect.void,
      onSome: ({ control }) => runSteps({ name: "runner", steps: control.restart }),
    }),
    { ...runs, runner: "restarted" as const } satisfies Restarted,
  );
}

function drainingRestart(deadline: `${number} minutes`): Effect.Effect<Restarted, CallFailure, Needs> {
  return Effect.gen(function* restartWithin() {
    const installed = yield* installedService;
    const after = afterFor("restart", Option.isSome(installed));
    const drained = yield* Effect.timeoutOption(stopVia({ after, now: false }), deadline);
    if (Option.isSome(drained)) {
      return yield* Option.match(drained.value, {
        onNone: () => Effect.succeed(notRunning),
        onSome: (waitedFor) => restartedVia(installed, { stoppedAtDeadline: [], waitedFor }),
      });
    }
    const stoppedNow = yield* stopVia({ after, now: true });
    return yield* restartedVia(installed, {
      stoppedAtDeadline: Option.getOrElse(stoppedNow, Arr.empty),
      waitedFor: [],
    });
  });
}

function runLine(now: boolean) {
  return ({ agent, messages }: Run): string => {
    const ids = Arr.join(Arr.map(messages, String), ", ");
    if (now) {
      return `Stopped ${agent}'s wake run (messages ${ids}).`;
    }
    return `Waited for ${agent}'s wake run (messages ${ids}).`;
  };
}

const outcomeLines: Readonly<Record<Outcome, string>> = {
  not_running: "No runner is running for this COOKOUT_STATE_DIR.",
  restarted: "Restarted the runner.",
  stopped: "Stopped the runner.",
};

function stoppedText({ now, runner, runs }: Stopped): string {
  return Arr.join([...Arr.map(runs, runLine(now)), outcomeLines[runner]], "\n");
}

const nowFlag = Flag.Boolean("now").pipe(
  Flag.withDefault(false),
  Flag.withDescription(
    "Stop the wake runs in progress at once instead of waiting for them; their mentions stay unread and wake " +
      "again on the next start.",
  ),
);

const DRAIN =
  "talks to the running runner for this COOKOUT_STATE_DIR through runner.sock: it starts no new wake run, waits " +
  "for the ones in progress to end (printing one line naming each), then ";

const INSTALLED =
  "On a runner `cookout runner install` made, it drains first and then goes through the service manager " +
  "(systemctl --user or launchctl), so the service stays installed.";

const stopCommand = Command.make("stop", { now: nowFlag }, ({ now }) =>
  answered({ effect: stopOrRestart({ now, verb: "stop" }), text: stoppedText }),
).pipe(
  Command.withDescription(
    `Stop the runner: it ${DRAIN}exits. Mentions heard meanwhile wake on the next start. ${INSTALLED} An ` +
      "installed service still starts at boot; `cookout runner uninstall` turns that off. With no runner running " +
      "it says so and exits 0.",
  ),
);

const restartCommand = Command.make("restart", { now: nowFlag }, ({ now }) =>
  answered({ effect: stopOrRestart({ now, verb: "restart" }), text: stoppedText }),
).pipe(
  Command.withDescription(
    `Restart the runner: it ${DRAIN}starts again with the registrations it finds. ${INSTALLED} With no runner ` +
      "running it is refused with runner_not_running, unless the runner is installed: then it starts the service.",
  ),
);

export { drainingRestart, restartCommand, stopCommand };
