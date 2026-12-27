import { Array as Arr, Effect, Equivalence, String as Str } from "effect";
import type { RegisteredSession, Registration } from "./registrations.ts";
import { SESSION_ID_PLACEHOLDER, claudeCodeWakeCommand, oldClaudeCodeWakeCommand } from "./default-wake-command.ts";
import type { AgentSessionStateFailure } from "./agent-session-state.ts";
import type { RunnerLog } from "./runner-log.ts";
import { printErrorLine } from "./output.ts";
import { saveRegistration } from "./registrations.ts";

type WakeCommand = Registration["wakeCommand"];

const sameWords = Arr.makeEquivalence(Equivalence.strictEqual<string>());

function filledFor({ sessionId = "" }: Registration, command: WakeCommand): WakeCommand {
  return Arr.map(command, Str.replaceAll(SESSION_ID_PLACEHOLDER, sessionId));
}

function runs(registration: Registration, command: WakeCommand): boolean {
  return sameWords(registration.wakeCommand, filledFor(registration, command));
}

function sayOwn({ agent }: Registration): Effect.Effect<void> {
  return printErrorLine({
    agent,
    wakeCommand: "own",
    warning:
      `${agent} still uses its own wake command. To switch it to the default, claude --bg, run ` +
      "`cookout runner register` in its session.",
  });
}

function saySwitched(log: RunnerLog, { agent, directory }: Registration): Effect.Effect<void> {
  const reason =
    `Switched ${agent} from the old default wake command, claude -p, to the new one, claude --bg. Run \`claude\` in ` +
    `${directory} once: if Claude Code asks you to trust this folder, accept, or its wake runs fail.`;
  return Effect.andThen(
    log.record(agent, { reason, type: "wake-command-switched" }),
    printErrorLine({ agent, wakeCommand: "switched", warning: reason }),
  );
}

function switchOldDefault(log: RunnerLog) {
  return (found: RegisteredSession): Effect.Effect<RegisteredSession, AgentSessionStateFailure> => {
    const { file, registration } = found;
    if (runs(registration, claudeCodeWakeCommand)) {
      return Effect.succeed(found);
    }
    if (!runs(registration, oldClaudeCodeWakeCommand)) {
      return Effect.as(sayOwn(registration), found);
    }
    const switched = {
      file,
      registration: { ...registration, wakeCommand: filledFor(registration, claudeCodeWakeCommand) },
    };
    return Effect.as(Effect.andThen(saveRegistration(switched), saySwitched(log, registration)), switched);
  };
}

export { switchOldDefault };
