import { eventRoutes } from "../../../events/server.ts";
import { presenceRoutes } from "../../../presence/server.ts";
import { triggerRoutes } from "../../../triggers/server.ts";

const liveRoutes = [...eventRoutes, ...presenceRoutes, ...triggerRoutes] as const;

export { liveRoutes };
export { assetStoreRoutes } from "../../../asset-store/server.ts";
export { languageRoutes } from "../../../language/server.ts";
export { presenceLayer } from "../../../presence/server.ts";
export { boardUpdateRoutes, releaseRegistryLive, updateCheckLayer } from "../../../releases/server.ts";
export { roleRoutes, rolesLayer } from "../../../roles/server.ts";
export { sectionRoutes, sectionsLayer } from "../../../sections/server.ts";
export { scheduledMessageRoutes, scheduledMessagesLayer } from "../../../scheduled-messages/server.ts";
export {
  BoardUrl,
  boardUrlLayer,
  mentionTriggersLayer,
  triggerCallerLive,
  triggerChangesLayer,
} from "../../../triggers/server.ts";
