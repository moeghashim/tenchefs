import { Argument, Command } from "effect/cli";
import { Option } from "effect";
import { answer } from "./output.ts";
import { isNudgeId } from "../../../inbox/index.ts";

const nudgeIdArgument = Argument.Int("nudge-id").pipe(
  Argument.filterMap(
    (value) => Option.liftPredicate(value, isNudgeId),
    (value) => `${String(value)} is not a nudge ID.`,
  ),
);

const snoozeCommand = Command.make("snooze", { id: nudgeIdArgument }, ({ id }) =>
  answer((client) => client.snoozeNudge(id)),
).pipe(
  Command.withDescription(
    "Snooze one of your nudges: it turns read, and its thread's quiet spell restarts now, so the next nudge is a " +
      "first one 3 days on, unless someone posts in it first. Prints the nudge, now read.",
  ),
);

const nudgeCommand = Command.make("nudge").pipe(
  Command.withDescription("Act on a nudge in your inbox."),
  Command.withSubcommands([snoozeCommand]),
);

export { nudgeCommand };
