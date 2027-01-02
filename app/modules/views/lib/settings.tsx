import type { ComponentProps, ReactNode } from "react";
import type { DisplayToggles, Layout } from "../../layout/index.ts";
import { Page, Pane, PaneHeader } from "../../design-system/layout.tsx";
import type { Session, SessionList } from "../../board/index.ts";
import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { SettingsSection } from "../../paths/index.ts";
import { SettingsSections } from "./settings-sections.tsx";
import { textOf } from "../../text/index.ts";
import { useSettingsLink } from "./use-settings-link.ts";

interface SettingsProps {
  readonly composer: Composer;
  readonly displayToggles: DisplayToggles;
  readonly keymap: ComponentProps<typeof SettingsSections>["keymap"];
  readonly language: ComponentProps<typeof SettingsSections>["language"];
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly section: SettingsSection | null;
  readonly session: Session;
  readonly sessionList: SessionList;
}

export function SettingsView(props: SettingsProps): ReactNode {
  const handleLogOut = props.session.logOut;
  useSettingsLink(props.section);
  return (
    <Pane>
      <PaneHeader description={textOf("settings.description")} sans title={textOf("settings.title")} />
      <Page label={textOf("settings.title")}>
        <SettingsSections
          composer={props.composer}
          displayToggles={props.displayToggles}
          keymap={props.keymap}
          language={props.language}
          layout={props.layout}
          me={props.me}
          section={props.section}
          onLogOut={handleLogOut}
          sessionList={props.sessionList}
        />
      </Page>
    </Pane>
  );
}
