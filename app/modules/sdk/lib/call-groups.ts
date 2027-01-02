import type {
  AgentCreationCalls,
  DescriptionCalls,
  NoReplyCalls,
  OfflineAlertsCalls,
} from "../../identities/client.ts";
import type { AssetStoreCalls, ChannelCalls, SectionCalls } from "../../channels/client.ts";
import type {
  AttachmentCalls,
  ClosedThreadCalls,
  MessageDeleteCalls,
  OpenThreadCalls,
  ScheduledMessageCalls,
  SearchCalls,
  ThreadSummaryCalls,
} from "../../messages/client.ts";
import type { IdentityMessageCountResponse, IdentityResponse } from "../../identities/index.ts";
import type { LanguageCalls, LoginCalls } from "./logins.ts";
import type { AgentApprovalCalls } from "./agent-sessions.ts";
import type { EventCalls } from "./events.ts";
import type { IdentityAvatarCalls } from "./avatars.ts";
import type { RoleCalls } from "../../roles/index.ts";
import type { TriggerCalls } from "./triggers.ts";

interface IdentityDeletionCalls {
  readonly deleteIdentity: (name: string) => Promise<IdentityResponse>;
  readonly countMessagesBy: (name: string) => Promise<IdentityMessageCountResponse>;
}

export type CallGroups = LoginCalls &
  AgentApprovalCalls &
  AgentCreationCalls<IdentityResponse> &
  AssetStoreCalls &
  AttachmentCalls &
  ChannelCalls &
  RoleCalls &
  SectionCalls &
  LanguageCalls &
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
  ThreadSummaryCalls &
  TriggerCalls &
  Pick<EventCalls, "presence" | "startWakeRun" | "endWakeRun" | "failWakeRun" | "reportRecovery">;
export type { IdentityDeletionCalls };
