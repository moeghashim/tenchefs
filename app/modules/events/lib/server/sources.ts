import type { DeactivationOffers, Inbox, Nudges, OfflineAlerts } from "../../../inbox/server.ts";
import type { SectionNeeds, TriggerNeeds } from "./subscriptions.ts";
import {
  agentJoinRequests,
  deactivatedQuietAgents,
  deactivationOffers,
  inboxItems,
  nudges,
  nudgesRead,
  reactionItems,
} from "./inbox-items.ts";
import { allChannels, channels, reactions, readReceipts, threads } from "./all-channels.ts";
import { connected, presence } from "./connected.ts";
import { identities, identityDeletions, roles } from "./identities.ts";
import { offlineAlerts, ownSections, subscriptions, triggers } from "./subscriptions.ts";
import type { AllChannelsNeeds } from "./all-channels.ts";
import type { BoardChangesNeeds } from "./board-changes.ts";
import type { EventSource } from "./source.ts";
import type { IdentitySourceNeeds } from "./identities.ts";
import type { LiveConnectionNeeds } from "./connected.ts";
import { boardChanges } from "./board-changes.ts";
import { heartbeat } from "./source.ts";
import { readPositions } from "./read-positions.ts";

type SourceNeeds =
  | Inbox
  | Nudges
  | DeactivationOffers
  | OfflineAlerts
  | AllChannelsNeeds
  | IdentitySourceNeeds
  | BoardChangesNeeds
  | LiveConnectionNeeds
  | SectionNeeds
  | TriggerNeeds;

const listening: readonly EventSource<SourceNeeds>[] = [
  inboxItems,
  reactionItems,
  nudges,
  nudgesRead,
  deactivationOffers,
  deactivatedQuietAgents,
  agentJoinRequests,
  readPositions,
  subscriptions,
  ownSections,
  offlineAlerts,
  triggers,
  allChannels,
  threads,
  identities,
  identityDeletions,
  roles,
  channels,
  ...boardChanges,
  readReceipts,
  reactions,
  presence,
  heartbeat,
];

const sources = { connected, listening } as const;

export { type SourceNeeds, sources };
