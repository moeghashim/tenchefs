import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { ReactNode } from "react";
import { RoleDetail } from "./role-detail.tsx";
import type { RoleEditing } from "../../board/index.ts";
import { RolesPane } from "./roles-pane.tsx";
import type { Route } from "../../paths/index.ts";

interface RolesRoutePaneProps {
  readonly composer: Composer;
  readonly keymap: Keymap;
  readonly me: IdentityName;
  readonly roleEditing: RoleEditing;
  readonly route: Extract<Route, { readonly name: "roles" | "role" }>;
}

export function RolesRoutePane(props: RolesRoutePaneProps): ReactNode {
  const { composer, me, roleEditing, route } = props;
  if (route.name === "roles") {
    return <RolesPane identities={composer.identities} me={me} roleEditing={roleEditing} />;
  }
  return (
    <RolesPane identities={composer.identities} me={me} roleEditing={roleEditing}>
      <RoleDetail
        editing={roleEditing}
        identities={composer.identities}
        keymap={props.keymap}
        me={me}
        name={route.role}
        route={route}
      />
    </RolesPane>
  );
}
