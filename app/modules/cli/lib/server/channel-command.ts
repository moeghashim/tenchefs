import { Argument, Command, Flag } from "effect/cli";
import { Effect, Option } from "effect";
import { answer, answered } from "./output.ts";
import { channelChanged, channelText, channelsText } from "./inbox-texts.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { UpdateChannelRequest } from "../../../sdk/index.ts";
import { callServer } from "./adapters/sdk.ts";

const NOTHING = {};

const channelCreateCommand = Command.make(
  "create",
  {
    description: Flag.String("description").pipe(
      Flag.optional,
      Flag.withDescription("What the channel is for, 1-500 characters."),
    ),
    name: Argument.String("name").pipe(Argument.withDescription("1-80 lowercase letters, digits or '-'.")),
  },
  ({ name, description }) => {
    const withDescription = Option.match(description, {
      onNone: () => NOTHING,
      onSome: (value) => ({ description: value }),
    });
    return answer({
      call: (client) => client.createChannel({ name, ...withDescription }),
      text: channelChanged("Created"),
    });
  },
).pipe(
  Command.withDescription(
    "Create a channel. Any identity can; a person is subscribed to it, and can unsubscribe to stop.",
  ),
);

const oneDescriptionChange: CallFailure = {
  code: "usage",
  message: "Give exactly one of --description <text> or --clear-description.",
};

function descriptionChange(
  description: Option.Option<string>,
  clear: boolean,
): Effect.Effect<UpdateChannelRequest, CallFailure> {
  if (Option.isSome(description) === clear) {
    return Effect.fail(oneDescriptionChange);
  }
  return Effect.succeed({ description: Option.getOrNull(description) });
}

const channelUpdateCommand = Command.make(
  "update",
  {
    clearDescription: Flag.Boolean("clear-description").pipe(
      Flag.withDefault(false),
      Flag.withDescription("Clear the channel's description."),
    ),
    description: Flag.String("description").pipe(
      Flag.optional,
      Flag.withDescription("What the channel is for, 1-500 characters."),
    ),
    name: Argument.String("name"),
  },
  ({ clearDescription, description, name }) =>
    answered({
      effect: Effect.flatMap(descriptionChange(description, clearDescription), (change) =>
        callServer((client) => client.updateChannel(name, change)),
      ),
      text: channelChanged("Updated"),
    }),
).pipe(
  Command.withDescription(
    "Change a channel's description with --description, or clear it with --clear-description (an admin or the channel's creator).",
  ),
);

const subscribedFlag = Flag.Boolean("subscribed").pipe(
  Flag.withDefault(false),
  Flag.withDescription("Only the channels you subscribe to."),
);

const channelListCommand = Command.make("list", { subscribed: subscribedFlag }, ({ subscribed }) => {
  if (subscribed) {
    return answer({ call: (client) => client.listSubscribedChannels(), text: channelsText });
  }
  return answer({ call: (client) => client.listChannels(), text: channelsText });
}).pipe(Command.withDescription("List every channel, by name, or with --subscribed only yours."));

const channelGetCommand = Command.make("get", { name: Argument.String("name") }, ({ name }) =>
  answer({ call: (client) => client.getChannel(name), text: channelText }),
).pipe(Command.withDescription("Show one channel."));

const channelDeleteCommand = Command.make("delete", { name: Argument.String("name") }, ({ name }) =>
  answer({ call: (client) => client.deleteChannel(name), text: channelChanged("Deleted") }),
).pipe(
  Command.withDescription(
    "Delete a channel (admin only). It is hidden with everything in it, its name stays taken, and channel restore brings it back.",
  ),
);

const channelRestoreCommand = Command.make("restore", { name: Argument.String("name") }, ({ name }) =>
  answer({ call: (client) => client.restoreChannel(name), text: channelChanged("Restored") }),
).pipe(Command.withDescription("Bring a deleted channel back with everything in it, as it was (admin only)."));

const channelCommand = Command.make("channel").pipe(
  Command.withDescription("Create, list, get, update, delete and restore channels."),
  Command.withSubcommands([
    channelCreateCommand,
    channelListCommand,
    channelGetCommand,
    channelUpdateCommand,
    channelDeleteCommand,
    channelRestoreCommand,
  ]),
);

export { channelCommand };
