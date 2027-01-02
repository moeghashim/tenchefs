import { FooterLink } from "../../design-system/layout.tsx";
import type { Identity } from "../../sdk/index.ts";
import { OwnName } from "./own-name.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

interface SidebarSettingsProps {
  readonly identity: Identity;
  readonly route: Route;
  readonly onLogOut: () => void;
}

export function SidebarSettings(props: SidebarSettingsProps): ReactNode {
  const { route } = props;
  const handleLogOut = props.onLogOut;
  return (
    <>
      <OwnName identity={props.identity} onLogOut={handleLogOut} route={route} />
      <FooterLink active={route.name === "settings"} href={hrefOf({ name: "settings", section: null })}>
        {textOf("sidebarSettings.settings")}
      </FooterLink>
    </>
  );
}
