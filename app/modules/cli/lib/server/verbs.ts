import {
  ackCommand,
  followCommand,
  inboxCommand,
  reactCommand,
  subscribeCommand,
  unfollowCommand,
  unreactCommand,
  unreadCommand,
  unsubscribeCommand,
} from "./inbox-command.ts";
import { agentKeyCommand, avatarCommand, identityCommand, keepCommand, nudgeCommand } from "./identity.ts";
import { approveJoinCommand, denyJoinCommand, joinCommand, leaveCommand, runnerCommand } from "./join-command.ts";
import { messageCommand, messageIdArgument, scheduleCommand } from "./message-command.ts";
import { searchCommand, threadCommandFor } from "./thread.ts";
import { assetCommand } from "./attachments.ts";
import { channelCommand } from "./channel-command.ts";
import { helpCommand } from "./help-monitor.ts";
import { roleCommand } from "./role-command.ts";
import { webhookCommandVerb } from "./command.ts";

const threadCommand = threadCommandFor(messageIdArgument);

export const verbCommands = [
  identityCommand,
  agentKeyCommand,
  channelCommand,
  roleCommand,
  messageCommand,
  assetCommand,
  avatarCommand,
  threadCommand,
  searchCommand,
  joinCommand,
  leaveCommand,
  approveJoinCommand,
  denyJoinCommand,
  inboxCommand,
  ackCommand,
  keepCommand,
  nudgeCommand,
  unreadCommand,
  reactCommand,
  unreactCommand,
  followCommand,
  unfollowCommand,
  subscribeCommand,
  unsubscribeCommand,
  scheduleCommand,
  webhookCommandVerb,
  runnerCommand,
  helpCommand,
] as const;
export { onRunnerHost } from "./join-command.ts";
