import { addressLimitLayer, limitsLayer } from "../../../limits/server.ts";
import {
  agentSessionOwnerRoutes,
  agentSessionRoutes,
  agentSessionsLayer,
  joinCodeRoutes,
  joinRequestRoutes,
  openJoinCodeRoutes,
  openJoinRequestRoutes,
} from "../../../agent-sessions/server.ts";
import {
  assetStoreRoutes,
  boardUpdateRoutes,
  languageRoutes,
  liveRoutes,
  mentionTriggersLayer,
  presenceLayer,
  roleRoutes,
  rolesLayer,
  scheduledMessageRoutes,
  scheduledMessagesLayer,
  sectionRoutes,
  sectionsLayer,
  triggerChangesLayer,
  updateCheckLayer,
} from "./live-routes.ts";
import {
  avatarRoutes,
  deactivationRoutes,
  deletionRoutes,
  descriptionRoutes,
  displayNameRoutes,
  displayNamesLayer,
  identitiesLayer,
  identityChangesLayer,
  identityRoutes,
  noReplyRoutes,
  offlineAlertsRoutes,
  openIdentityRoutes,
  transferRoutes,
} from "../../../identities/server.ts";
import { channelRoutes, channelsLayer } from "../../../channels/server.ts";
import {
  deactivationOffersLayer,
  inboxLayer,
  inboxRoutes,
  nudgesLayer,
  offlineAlertsLayer,
} from "../../../inbox/server.ts";
import { messageRoutes, messagesLayer, reactionsLayer, readReceiptsLayer } from "../../../messages/server.ts";
import {
  webhookCommandChangesLayer,
  webhookCommandRoutes,
  webhookCommandsLayer,
} from "../../../webhook-commands/server.ts";
import { Layer } from "effect";
import type { Route } from "../../../http/server.ts";

type NeedsOf<Routes> = Routes extends readonly Route<infer Needs>[] ? Needs : never;

type RouteNeeds =
  | NeedsOf<typeof identityRoutes>
  | NeedsOf<typeof displayNameRoutes>
  | NeedsOf<typeof descriptionRoutes>
  | NeedsOf<typeof avatarRoutes>
  | NeedsOf<typeof languageRoutes>
  | NeedsOf<typeof agentSessionOwnerRoutes>
  | NeedsOf<typeof channelRoutes>
  | NeedsOf<typeof roleRoutes>
  | NeedsOf<typeof sectionRoutes>
  | NeedsOf<typeof messageRoutes>
  | NeedsOf<typeof agentSessionRoutes>
  | NeedsOf<typeof inboxRoutes>
  | NeedsOf<typeof liveRoutes>
  | NeedsOf<typeof boardUpdateRoutes>
  | NeedsOf<typeof webhookCommandRoutes>
  | NeedsOf<typeof scheduledMessageRoutes>
  | NeedsOf<typeof assetStoreRoutes>;

type OpenNeeds = NeedsOf<typeof openIdentityRoutes> | NeedsOf<typeof openJoinRequestRoutes>;

export const routes: readonly Route<RouteNeeds>[] = [
  ...identityRoutes,
  ...displayNameRoutes,
  ...descriptionRoutes,
  ...avatarRoutes,
  ...languageRoutes,
  ...transferRoutes,
  ...noReplyRoutes,
  ...offlineAlertsRoutes,
  ...deactivationRoutes,
  ...deletionRoutes,
  ...channelRoutes,
  ...roleRoutes,
  ...sectionRoutes,
  ...messageRoutes,
  ...agentSessionRoutes,
  ...agentSessionOwnerRoutes,
  ...joinRequestRoutes,
  ...joinCodeRoutes,
  ...inboxRoutes,
  ...liveRoutes,
  ...boardUpdateRoutes,
  ...webhookCommandRoutes,
  ...scheduledMessageRoutes,
  ...assetStoreRoutes,
];

export const openRoutes: readonly Route<OpenNeeds>[] = [
  ...openIdentityRoutes,
  ...openJoinRequestRoutes,
  ...openJoinCodeRoutes,
];

export const domainLayers = Layer.mergeAll(
  identitiesLayer,
  displayNamesLayer,
  Layer.provideMerge(nudgesLayer, inboxLayer),
  webhookCommandsLayer,
  limitsLayer,
  addressLimitLayer,
  presenceLayer,
  scheduledMessagesLayer,
  updateCheckLayer,
).pipe(
  Layer.provideMerge(
    Layer.mergeAll(
      messagesLayer,
      agentSessionsLayer,
      deactivationOffersLayer,
      offlineAlertsLayer,
      channelsLayer,
      rolesLayer,
      sectionsLayer,
    ),
  ),
  Layer.provideMerge(
    Layer.mergeAll(
      identityChangesLayer,
      webhookCommandChangesLayer,
      readReceiptsLayer,
      reactionsLayer,
      triggerChangesLayer,
    ),
  ),
  (board) => Layer.provideMerge(mentionTriggersLayer, board),
);

export { BoardUrl, boardUrlLayer, releaseRegistryLive, triggerCallerLive } from "./live-routes.ts";
export { installedBoardUpdates } from "./board-updates-live.ts";
