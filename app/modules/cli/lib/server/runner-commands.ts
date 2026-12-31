import { Argument, Command, Flag } from "effect/cli";
import { Array as Arr, Effect, Option } from "effect";
import { answered, printAnswer, printLine, printLines, printText, refused, stillJson } from "./output.ts";
import { registerHere, unregister } from "./registrations.ts";
import { runnerStatus, statusLines } from "./runner-state.ts";
import type { Redelivered } from "./runner-socket.ts";
import { SESSION_ID_PLACEHOLDER } from "./default-wake-command.ts";
import { redeliverVia } from "./runner-socket.ts";
import { runnerEvents } from "./runner-log.ts";

const wakeCommandArgument = Argument.String("wake-command").pipe(
  Argument.variadic(),
  Argument.withDescription(
    `The wake command's argv, after --, run with no shell. ${SESSION_ID_PLACEHOLDER} becomes this harness session's ID ` +
      "(Claude Code's CLAUDE_CODE_SESSION_ID, the only harness that gives one today). Leave it out for Claude Code's " +
      `default: claude --bg --resume ${SESSION_ID_PLACEHOLDER} --allowedTools 'Bash(cookout:*)'.`,
  ),
);

const registerCommand = Command.make("register", { wake: wakeCommandArgument }, ({ wake }) =>
  answered({ effect: registerHere(wake), text: stillJson }),
).pipe(
  Command.withDescription(
    "Register this joined harness session with the runner: cookout runner register, or cookout runner register -- " +
      "<wake command…>. In Claude Code the default starts the session as a background session, which stays up " +
      "after its turn. Registering again replaces the wake command. Keeps the agent, the board, this folder, PATH and the wake command " +
      `(with ${SESSION_ID_PLACEHOLDER} filled in) in a ` +
      "mode-600 file beside the session's agent session state. Refused with not_joined before join.",
  ),
);

const agentArgument = Argument.String("agent").pipe(
  Argument.withDescription("The registered agent, as `cookout runner status` names it."),
);

const unregisterCommand = Command.make("unregister", { agent: agentArgument }, ({ agent }) =>
  answered({ effect: unregister(agent), text: stillJson }),
).pipe(
  Command.withDescription(
    "Delete the agent's registration: a running runner closes that agent's live connection and starts no more " +
      "wake runs for it, and a run in progress finishes. `cookout leave` does the same for its own session. " +
      "Refused with not_registered when no registration names the agent.",
  ),
);

const jsonFlag = Flag.Boolean("json").pipe(Flag.withDefault(false), Flag.withDescription("Print the status as JSON."));

function printStatus(json: boolean) {
  return (status: Effect.Success<typeof runnerStatus>): Effect.Effect<void> => {
    if (json) {
      return printAnswer({ text: stillJson, value: status });
    }
    return Effect.forEach(statusLines(status), printText, { concurrency: 1, discard: true });
  };
}

const statusCommand = Command.make("status", { json: jsonFlag }, ({ json }) =>
  Effect.matchEffect(runnerStatus, { onFailure: refused, onSuccess: printStatus(json) }),
).pipe(
  Command.withDescription(
    "List each registration: its agent, its folder, and whether the runner is connecting, connected, retrying an " +
      "unavailable board (with its last error) or running a " +
      "wake run for it, or no runner is running, and its last wake run: when it started, how it ended and its " +
      "output file; then each dropped registration, with the refusal that dropped it " +
      "and when. It warns when an open Claude Code session would hold or refuse the runner's messages " +
      "(crossSessionInbound), naming the launch line that accepts them, as liveDelivery with its harness in --json; " +
      "live delivery works only for Claude Code today. --json prints the same as JSON. It prints " +
      "no token.",
  ),
);

const logsAgentArgument = Argument.String("agent").pipe(
  Argument.optional,
  Argument.withDescription("Only this agent's events."),
);

const logsCommand = Command.make("logs", { agent: logsAgentArgument }, ({ agent }) =>
  Effect.gen(function* printRunnerEvents() {
    const events = yield* runnerEvents;
    const shown = Arr.filter(events, (event) =>
      Option.match(agent, { onNone: () => true, onSome: (name) => event.agent === name }),
    );
    yield* Effect.forEach(shown, (event) => printLine({ line: event, text: stillJson }), {
      concurrency: 1,
      discard: true,
    });
  }),
).pipe(
  Command.withDescription(
    "Print the runner's event log, one JSON line per event, oldest first: runner-start, connect, mention, " +
      "delivered-live and fell-back (with its reason, each naming the harness it came from), woken, wake-run-start (naming the run's output file), exit (with " +
      "reason memory-cap when the run's memory cap stopped it), wake-failed, wake-run-memory-uncapped (with why runs " +
      "go uncapped), wake-command-switched (naming the folder Claude Code must trust), session-file-moved (with the Claude Code session file from an earlier boot and where it was moved to), live-retry, session-unreachable, session-stopped, session-stop-failed, resume-failed, session-started-fresh, recovered and not-recovered (the steps of recovering a session that refuses mentions), skip, stand-down, unregister, refusal and runner-stop (with its stage: requested, drained or " +
      "stopped), each with the agent and the time. Give an agent to print only its events. It holds message " +
      "IDs, never a mention's text or a token. Each wake run's stdout and stderr are in its own file under runs/ " +
      "in the state folder; an agent's oldest files are deleted once its files pass 1 MiB.",
  ),
);

const redeliverAgentFlag = Flag.String("agent").pipe(
  Flag.optional,
  Flag.withDescription("Only this agent's undelivered mentions."),
);

const ONE_MENTION = 1;
const NONE = 0;

function mentions(count: number): string {
  if (count === ONE_MENTION) {
    return "1 undelivered mention";
  }
  return `${String(count)} undelivered mentions`;
}

function redeliveredText(lines: readonly Redelivered[]): string {
  const redelivered = Arr.filter(lines, (line) => line.redelivered > NONE);
  if (!Arr.isReadonlyArrayNonEmpty(redelivered)) {
    return "Nothing undelivered.";
  }
  return Arr.join(
    Arr.map(redelivered, ({ agent, redelivered: count }) => `Gave ${agent} a new wake run for ${mentions(count)}.`),
    "\n",
  );
}

const redeliverCommand = Command.make("redeliver", { agent: redeliverAgentFlag }, ({ agent }) =>
  Effect.matchEffect(redeliverVia(agent), {
    onFailure: refused,
    onSuccess: (lines) => printLines({ lines, text: redeliveredText }),
  }),
).pipe(
  Command.withDescription(
    "Tell the running runner for this COOKOUT_STATE_DIR to forget the run count of every undelivered mention " +
      "(one that went to two wake runs and is still unread), for every agent it wakes or only --agent, after " +
      "whatever made the runs fail is fixed. Each such agent then gets one new wake run with all its unread " +
      "mentions, or, if a run is going, gets them when it ends. It doesn't restart the runner and kills no run. " +
      "Refused with runner_not_running when no runner is running.",
  ),
);

export { logsCommand, redeliverCommand, registerCommand, statusCommand, unregisterCommand };
