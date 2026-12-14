import type {
  AgentCreationCalls,
  DescriptionCalls,
  NoReplyCalls,
  OfflineAlertsCalls,
} from "../../identities/client.ts";
import type {
  AttachmentCalls,
  ClosedThreadCalls,
  MessageDeleteCalls,
  OpenThreadCalls,
  ScheduledMessageCalls,
  SearchCalls,
} from "../../messages/client.ts";
import type { IdentityMessageCountResponse, IdentityResponse } from "../../identities/index.ts";
import type { AgentApprovalCalls } from "./agent-sessions.ts";
import type { ChannelCalls } from "../../channels/client.ts";
import type { EventCalls } from "./events.ts";
import type { IdentityAvatarCalls } from "./avatars.ts";
import type { LoginCalls } from "./logins.ts";
import type { RoleCalls } from "../../roles/index.ts";
import type { TriggerCalls } from "./triggers.ts";

interface IdentityDeletionCalls {
  readonly deleteIdentity: (name: string) => Promise<IdentityResponse>;
  readonly countMessagesBy: (name: string) => Promise<IdentityMessageCountResponse>;
}

export type CallGroups = LoginCalls &
  AgentApprovalCalls &
  AgentCreationCalls<IdentityResponse> &
  AttachmentCalls &
  ChannelCalls &
  RoleCalls &
  IdentityAvatarCalls &
  IdentityDeletionCalls &
  DescriptionCalls<IdentityResponse> &
  NoReplyCalls<IdentityResponse> &
  OfflineAlertsCalls<IdentityResponse> &
  ClosedThreadCalls &
  MessageDeleteCalls &
  OpenThreadCalls &
  SearchCalls &
  ScheduledMessageCalls &
  TriggerCalls &
  Pick<EventCalls, "presence" | "startWakeRun" | "endWakeRun" | "failWakeRun">;
export type { IdentityDeletionCalls };
