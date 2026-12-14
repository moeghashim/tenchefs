import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { Layout } from "../../layout/index.ts";
import { MembersPane } from "./members-pane.tsx";
import { MembersPanels } from "./members-panels.tsx";
import type { MembersRoute } from "./members-tab.ts";
import type { ReactNode } from "react";
import type { RoleEditing } from "../../board/index.ts";
import { useSyncExternalStore } from "react";

interface MembersProps {
  readonly composer: Composer;
  readonly keymap: Keymap;
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly roleEditing: RoleEditing;
  readonly route: MembersRoute;
}

export function MembersView(props: MembersProps): ReactNode {
  const { composer, keymap, me, route } = props;
  const everyone = useSyncExternalStore(composer.identities.subscribe, composer.identities.snapshot);
  return (
    <>
      <MembersPane
        composer={composer}
        keymap={keymap}
        layout={props.layout}
        me={me}
        everyone={everyone}
        roleEditing={props.roleEditing}
        route={route}
      />
      <MembersPanels composer={composer} everyone={everyone} keymap={keymap} me={me} route={route} />
    </>
  );
}
