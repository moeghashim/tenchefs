import type { Identity, IdentityName } from "../../sdk/index.ts";
import { deletableBy, ownLoginLinkBy, transferableBy } from "./profile-rights.ts";
import { AdminToggle } from "./admin-toggle.tsx";
import type { Identities } from "../../composer/index.ts";
import { ManageActions } from "./manage-actions.tsx";
import { OfflineAlertsSwitch } from "./offline-alerts-switch.tsx";
import { OwnLoginLink } from "./own-login-link.tsx";
import { ProfileSection } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

function ownAgentOf(identity: Identity, me: IdentityName): boolean {
  return identity.kind === "agent" && identity.owner === me && identity.deactivated !== true;
}

function alertsOn(identity: Identity): boolean {
  return identity.kind !== "agent" || identity.offlineAlerts !== false;
}

interface ProfileManageProps {
  readonly actionable: boolean;
  readonly identities: Identities;
  readonly identity: Identity;
  readonly me: IdentityName;
}

export function ProfileManage(props: ProfileManageProps): ReactNode {
  const { identities, identity, me } = props;
  const listed = useSyncExternalStore(identities.subscribe, identities.snapshot);
  const viewing = { identity, listed, me };
  return (
    <ProfileSection label={textOf("profileManage.section")}>
      <AdminToggle identities={identities} identity={identity} me={me} />
      {ownAgentOf(identity, me) && (
        <OfflineAlertsSwitch actions={identities.actions(identity.name)} on={alertsOn(identity)} />
      )}
      {props.actionable && (
        <ManageActions
          actions={identities.actions(identity.name)}
          deletable={deletableBy(viewing)}
          identity={identity}
          transfer={transferableBy(viewing)}
        />
      )}
      {ownLoginLinkBy(viewing) && <OwnLoginLink actions={identities.actions(identity.name)} name={identity.name} />}
    </ProfileSection>
  );
}
