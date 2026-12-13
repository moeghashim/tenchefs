import { Argument, Command } from "effect/cli";
import { answer, stillJson } from "./output.ts";
import { Option } from "effect";
import { isNudgeId } from "../../../inbox/index.ts";

const nudgeIdArgument = Argument.Int("nudge-id").pipe(
  Argument.filterMap(
    (value) => Option.liftPredicate(value, isNudgeId),
    (value) => `${String(value)} is not a nudge ID.`,
  ),
);

const snoozeCommand = Command.make("snooze", { id: nudgeIdArgument }, ({ id }) =>
  answer({ call: (client) => client.snoozeNudge(id), text: stillJson }),
).pipe(
  Command.withDescription(
    "Snooze one of your nudges: it turns read, and its thread's quiet spell restarts now, so the next nudge is a " +
      "first one 3 days on, unless someone posts in it first. Prints the nudge, now read.",
  ),
);

const readCommand = Command.make("read", { id: nudgeIdArgument }, ({ id }) =>
  answer({ call: (client) => client.markNudgeRead(id), text: stillJson }),
).pipe(
  Command.withDescription(
    "Mark one of your nudges read: it leaves your inbox, and unlike a snooze its thread's quiet spell doesn't " +
      "restart. Prints the nudge, now read.",
  ),
);

const nudgeCommand = Command.make("nudge").pipe(
  Command.withDescription("Act on a nudge in your inbox."),
  Command.withSubcommands([readCommand, snoozeCommand]),
);

export { nudgeCommand };
