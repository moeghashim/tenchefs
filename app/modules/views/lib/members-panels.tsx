import type { Identity, IdentityName } from "../../sdk/index.ts";
import type { Composer } from "../../composer/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { MembersRoute } from "./members-tab.ts";
import { ProfileView } from "./profile.tsx";
import type { ReactNode } from "react";
import { profileCloseHref } from "./members-tab.ts";

interface MembersPanelsProps {
  readonly composer: Composer;
  readonly everyone: readonly Identity[];
  readonly keymap: Keymap;
  readonly me: IdentityName;
  readonly route: MembersRoute;
}

export function MembersPanels(props: MembersPanelsProps): ReactNode {
  const { composer, me, route } = props;
  if (route.name === "profile") {
    return (
      <ProfileView
        closeHref={profileCloseHref({ everyone: props.everyone, route })}
        composer={composer}
        keymap={props.keymap}
        me={me}
        name={route.identity}
      />
    );
  }
  return null;
}
