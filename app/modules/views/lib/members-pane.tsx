import type { IdentitiesRoute, MembersRoute } from "./members-tab.ts";
import type { Identity, IdentityName } from "../../sdk/index.ts";
import type { Composer } from "../../composer/index.ts";
import { IdentitiesPane } from "./identities-pane.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { Layout } from "../../layout/index.ts";
import type { ReactNode } from "react";
import type { RoleEditing } from "../../board/index.ts";
import { RolesRoutePane } from "./roles-route-pane.tsx";
import { identitiesTabOf } from "./members-tab.ts";
import { pageOf } from "../../paths/index.ts";

interface MembersPaneProps {
  readonly composer: Composer;
  readonly everyone: readonly Identity[];
  readonly keymap: Keymap;
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly roleEditing: RoleEditing;
  readonly route: MembersRoute;
}

function openOf(route: IdentitiesRoute): IdentityName | null {
  if (route.name === "profile") {
    return route.identity;
  }
  return null;
}

export function MembersPane(props: MembersPaneProps): ReactNode {
  const { composer, everyone, me, roleEditing, route } = props;
  if (route.name === "roles" || route.name === "role") {
    return <RolesRoutePane composer={composer} keymap={props.keymap} me={me} roleEditing={roleEditing} route={route} />;
  }
  return (
    <IdentitiesPane
      identities={composer.identities}
      keymap={props.keymap}
      layout={props.layout}
      me={me}
      open={openOf(route)}
      page={pageOf(route)}
      tab={identitiesTabOf({ everyone, route })}
    />
  );
}
