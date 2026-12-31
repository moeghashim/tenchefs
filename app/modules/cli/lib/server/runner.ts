import { Array as Arr, Effect, Option } from "effect";
import { runPlace, wakeRunMemoryFlag } from "./run-place.ts";
import type { AgentSessionStateNeeds } from "./agent-session-state.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import { Command } from "effect/cli";
import type { RunPlace } from "./run-place.ts";
import type { Spawner } from "./wake-queue.ts";
import { refused } from "./output.ts";
import { registrationsFound } from "./registrations.ts";
import { startWaking } from "./runner-starting.ts";
import { unreadableReport } from "./runner-unreadable.ts";

const noRegistrations: CallFailure = {
  code: "not_registered",
  message:
    "No agent is registered to wake. Inside a joined harness session run `cookout runner register -- <wake command…>`, " +
    "or join with `cookout join --as <name> --wake -- <wake command…>`.",
};

const runnerStopped: CallFailure = { code: "cli_error", message: "Every registered agent's live connection ended." };

type Ending = Effect.Success<RunPlace["socket"]["ended"]>;

function runOnce(cap: string): Effect.Effect<Ending, CallFailure, AgentSessionStateNeeds | Spawner> {
  return Effect.scoped(
    Effect.gen(function* runRegistrations() {
      const { registered, unreadable } = yield* registrationsFound;
      const skipped = yield* unreadableReport;
      yield* skipped.report(unreadable);
      const place = yield* runPlace(cap);
      if (!Arr.isReadonlyArrayNonEmpty(registered) || Option.isNone(place)) {
        return yield* Effect.fail(noRegistrations);
      }
      const listened = Effect.andThen(
        startWaking({ place: place.value, registered, skipped }),
        Effect.fail(runnerStopped),
      );
      return yield* Effect.raceFirst(listened, place.value.socket.ended);
    }),
  );
}

function runAll(cap: string): Effect.Effect<void, CallFailure, AgentSessionStateNeeds | Spawner> {
  return Effect.flatMap(runOnce(cap), (ending) => {
    if (ending === "restart") {
      return Effect.suspend(() => runAll(cap));
    }
    return Effect.void;
  });
}

const startCommand = Command.make("start", { memory: wakeRunMemoryFlag }, ({ memory }) =>
  Effect.matchEffect(runAll(memory), { onFailure: refused, onSuccess: Effect.succeed }),
).pipe(
  Command.withDescription(
    "Run the runner in the foreground: one live connection per registration, as its agent, and on a mention a " +
      "wake run of its wake command, in the registered folder with the registered PATH, an inbox JSON of the " +
      "waiting mentions on stdin. As it starts, it switches each registration on the old Claude Code default, " +
      "claude -p, to the default, claude --bg, and leaves any other wake command alone, with one stderr line for " +
      "each. On start, an agent's unread mentions go to one run. One agent's runs never " +
      "overlap: mentions heard during a run wait, with a stdout line each, and go to the next run together, less " +
      "any the agent acked meanwhile; a mention left unacked goes to one more run. It prints one stderr line once " +
      "every connection is open, and one stdout line as each run exits or is skipped. It never acks. A registration " +
      "made while it runs gets its own connection and catch-up, and a registration made again takes effect at that " +
      "agent's next run; it notices them by a watch on the state folder, and reads the folder again every 5 seconds " +
      "for file systems whose watches miss changes. A registration it can't read yet is skipped with one stderr " +
      "line until it is whole. When a " +
      "cookout watch for an agent replaces its connection, it stands down for that agent, dropping its waiting " +
      "mentions, until the agent is offline; then it reconnects and its unread mentions go to one run. When a " +
      "Claude Code agent's session is open, it writes the mentions into that session's inbox socket instead, as " +
      "one line of untrusted board data, and starts a wake run only if they aren't acked within 10 minutes. On " +
      "Linux with a systemd user session, each wake run starts under systemd-run --user --scope with a memory cap on " +
      "its whole process tree, 8G unless --wake-run-memory says otherwise; a run the cap stops exits with reason " +
      "memory-cap and its mentions are undelivered at once, until cookout runner redeliver. Without systemd-run, " +
      "runs go uncapped, with one wake-run-memory-uncapped event in the runner log as it starts. A wake command with " +
      "claude --bg starts a background session that stays up after its turn and through a runner restart: its run " +
      "ends with the turn, the cap stays on the session, and the runner stops it only when it refuses mentions twice, " +
      "60 seconds apart: then it resumes the session, or starts a new one if it can't. " +
      "`cookout runner stop` ends it with exit code 0, and `cookout runner restart` starts it again in this process.",
  ),
);

export { startCommand };
