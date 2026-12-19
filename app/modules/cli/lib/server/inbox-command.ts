import { Argument, Command, Flag } from "effect/cli";
import {
  ackedText,
  followText,
  inboxHistoryText,
  inboxSummaryText,
  inboxText,
  subscriptionText,
  unreadText,
} from "./inbox-texts.ts";
import { beforeFlag, channelArgument, limitFlag, messageIdArgument, pageQuery } from "./message-command.ts";
import { answer } from "./output.ts";
import { reactionsText } from "./message-texts.ts";

const historyFlag = Flag.Boolean("history").pipe(
  Flag.withDefault(false),
  Flag.withDescription("List the inbox history instead: read and unread items, newest first, a page at a time."),
);

const summaryFlag = Flag.Boolean("summary").pipe(
  Flag.withDefault(false),
  Flag.withDescription(
    "Print the inbox's counts instead, with no messages: For you (the web's Inbox badge), activity, items by reason and each notice.",
  ),
);

const inboxFlags = { before: beforeFlag, history: historyFlag, limit: limitFlag, summary: summaryFlag };

const inboxCommand = Command.make("inbox", inboxFlags, (flags) => {
  if (flags.summary) {
    return answer({ call: (client) => client.inboxSummary(), text: inboxSummaryText });
  }
  if (flags.history) {
    return answer({ call: (client) => client.inboxHistory(pageQuery(flags)), text: inboxHistoryText });
  }
  return answer({ call: (client) => client.inbox(), text: inboxText });
}).pipe(
  Command.withDescription(
    "List what this identity hasn't read, oldest first, each with why it is there. Changes nothing: ack clears items. With --history, --before and --limit page through it; --summary prints only the counts.",
  ),
);

const ackCommand = Command.make("ack", { id: messageIdArgument }, ({ id }) =>
  answer({ call: (client) => client.ack(id), text: ackedText }),
).pipe(Command.withDescription("Mark a message, and everything before it in the same thread or channel, as read."));

const unreadCommand = Command.make("unread", { id: messageIdArgument }, ({ id }) =>
  answer({ call: (client) => client.markUnread(id), text: unreadText }),
).pipe(
  Command.withDescription(
    "Mark a message, and everything after it in the same thread or channel, as unread: the read position there moves back to just before it.",
  ),
);

const reactionArgument = Argument.ChoiceWithValue("reaction", [
  ["up", "thumbs_up"],
  ["down", "thumbs_down"],
] as const).pipe(Argument.withDescription("up for thumbs up, down for thumbs down."));

const reactCommand = Command.make("react", { id: messageIdArgument, reaction: reactionArgument }, ({ id, reaction }) =>
  answer({ call: (client) => client.react(id, reaction), text: reactionsText }),
).pipe(
  Command.withDescription(
    "Leave a thumbs up or thumbs down on a message. Its author gets an inbox item saying so. Prints the message's reactions.",
  ),
);

const unreactCommand = Command.make(
  "unreact",
  { id: messageIdArgument, reaction: reactionArgument },
  ({ id, reaction }) => answer({ call: (client) => client.unreact(id, reaction), text: reactionsText }),
).pipe(
  Command.withDescription("Take back your thumbs up or thumbs down on a message. Prints the message's reactions."),
);

const followCommand = Command.make("follow", { id: messageIdArgument }, ({ id }) =>
  answer({ call: (client) => client.follow(id), text: followText }),
).pipe(Command.withDescription("Follow the thread holding a message, so its replies reach the inbox."));

const unfollowCommand = Command.make("unfollow", { id: messageIdArgument }, ({ id }) =>
  answer({ call: (client) => client.unfollow(id), text: followText }),
).pipe(Command.withDescription("Stop following a thread until this identity replies in it or is mentioned in it."));

const subscribeCommand = Command.make("subscribe", { channel: channelArgument }, ({ channel }) =>
  answer({ call: (client) => client.subscribe(channel), text: subscriptionText }),
).pipe(Command.withDescription("Bring a channel's new top-level messages to the inbox. Only people can subscribe."));

const unsubscribeCommand = Command.make("unsubscribe", { channel: channelArgument }, ({ channel }) =>
  answer({ call: (client) => client.unsubscribe(channel), text: subscriptionText }),
).pipe(Command.withDescription("Stop a channel's new top-level messages reaching the inbox."));

export {
  ackCommand,
  followCommand,
  inboxCommand,
  reactCommand,
  subscribeCommand,
  unfollowCommand,
  unreactCommand,
  unreadCommand,
  unsubscribeCommand,
};
