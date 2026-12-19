import { Array as Arr, Effect, String as Str } from "effect";
import type { CommandLineNeeds } from "./command-line.ts";
import type { Scope } from "effect";
import type { WakeBoard } from "./wake-board.ts";
import { parseLine } from "./cli.ts";
import { runCookout } from "./command-line.ts";

interface Redelivery {
  readonly exitCode: number;
  readonly lines: readonly unknown[];
  readonly stderrJson: unknown;
  readonly stdout: string;
}

interface Redelivering {
  readonly args?: readonly string[];
  readonly on: WakeBoard;
  readonly stdoutTerminal?: boolean;
}

function redeliverOn({
  args = [],
  on,
  stdoutTerminal = false,
}: Redelivering): Effect.Effect<Redelivery, never, CommandLineNeeds | Scope.Scope> {
  return Effect.map(
    runCookout({ args: ["runner", "redeliver", ...args], env: { COOKOUT_STATE_DIR: on.folder }, stdoutTerminal }),
    ({ exitCode, stderrJson, stdout }) => ({
      exitCode,
      lines: Arr.map(Arr.filter(Str.split("\n")(stdout), Str.isNonEmpty), parseLine),
      stderrJson,
      stdout,
    }),
  );
}

export { type Redelivery, redeliverOn };
