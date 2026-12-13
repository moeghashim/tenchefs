import { Argument, Command, Flag } from "effect/cli";
import { answer, stillJson } from "./output.ts";

const identityNoReplyCommand = Command.make(
  "no-reply",
  {
    name: Argument.String("agent").pipe(Argument.withDescription("The agent's name.")),
    remove: Flag.Boolean("remove").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Make it an agent that reads its mentions again instead."),
    ),
  },
  ({ name, remove }) => {
    if (remove) {
      return answer({ call: (client) => client.removeNoReply(name), text: stillJson });
    }
    return answer({ call: (client) => client.makeNoReply(name), text: stillJson });
  },
).pipe(
  Command.withDescription(
    "Make an agent no-reply, which only posts (its owner or an admin), or an agent again with --remove. A typed @name of a no-reply agent mentions no one, and it can't watch, read an inbox or join.",
  ),
);

const identityOfflineAlertsCommand = Command.make(
  "offline-alerts",
  {
    name: Argument.String("agent").pipe(Argument.withDescription("The agent's name.")),
    off: Flag.Boolean("off").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Turn them off, for an agent that is expected to go offline, and clear its current one."),
    ),
  },
  ({ name, off }) => {
    if (off) {
      return answer({ call: (client) => client.turnOffOfflineAlerts(name), text: stillJson });
    }
    return answer({ call: (client) => client.turnOnOfflineAlerts(name), text: stillJson });
  },
).pipe(
  Command.withDescription(
    "Turn an agent's offline alerts on (the default), or off with --off for one expected to go offline, such as one on a laptop (its owner only). With them off, its unexpected drops, failing trigger URL and failed wake runs raise no alert in your Inbox.",
  ),
);

export { identityNoReplyCommand, identityOfflineAlertsCommand };
