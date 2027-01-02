import type { AdminsAwaitingLoginLinksSection } from "./moving-over.ts";
import type { AgentKeysSection } from "./agent-keys.ts";
import type { IdentitiesSection } from "./identities.ts";
import type { LineageSection } from "./credential-lineage.ts";
import type { LoginLinksSection } from "./login-links.ts";
import type { LoginRequestsSection } from "./login-requests.ts";
import type { OfflineAlertsSection } from "./offline-alerts.ts";
import type { ReachSections } from "./reach-sections.ts";
import type { SetupLinksSection } from "./setup-links.ts";

export type SectionsBesideIdentities = AdminsAwaitingLoginLinksSection &
  AgentKeysSection &
  LoginRequestsSection &
  LoginLinksSection &
  SetupLinksSection &
  LineageSection &
  ReachSections &
  OfflineAlertsSection;

export type IdentitySections = IdentitiesSection & SectionsBesideIdentities;
