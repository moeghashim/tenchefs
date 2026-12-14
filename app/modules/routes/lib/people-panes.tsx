import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { Layout } from "../../layout/index.ts";
import { MembersView } from "../../views/index.tsx";
import type { ReactNode } from "react";
import type { RoleEditing } from "../../board/index.ts";
import type { Route } from "../../paths/index.ts";

interface PeoplePanesProps {
  readonly composer: Composer;
  readonly keymap: Keymap;
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly roleEditing: RoleEditing;
  readonly route: Extract<Route, { readonly name: "people" | "agents" | "profile" | "roles" | "role" }>;
}

export function PeoplePanes(props: PeoplePanesProps): ReactNode {
  return (
    <MembersView
      composer={props.composer}
      keymap={props.keymap}
      layout={props.layout}
      me={props.me}
      roleEditing={props.roleEditing}
      route={props.route}
    />
  );
}
