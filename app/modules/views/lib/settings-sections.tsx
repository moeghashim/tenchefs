import type { ComponentProps, ReactNode } from "react";
import type { DisplayToggles, Layout } from "../../layout/index.ts";
import { AppearanceSection } from "./appearance-section.tsx";
import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import { PageSection } from "../../design-system/layout.tsx";
import { SessionsSection } from "./sessions-section.tsx";
import type { SettingsSection } from "../../paths/index.ts";
import { YouSection } from "./you-section.tsx";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

interface SettingsSectionsProps {
  readonly composer: Composer;
  readonly displayToggles: DisplayToggles;
  readonly keymap: ComponentProps<typeof SessionsSection>["keymap"];
  readonly language: ComponentProps<typeof AppearanceSection>["language"];
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly section: SettingsSection | null;
  readonly onLogOut: () => void;
  readonly sessionList: ComponentProps<typeof SessionsSection>["sessionList"];
}

export function SettingsSections(props: SettingsSectionsProps): ReactNode {
  const { section } = props;
  return (
    <>
      <PageSection
        focused={section === "account"}
        href={hrefOf({ name: "settings", section: "account" })}
        label={textOf("settingsSections.you")}
      >
        <YouSection composer={props.composer} me={props.me} />
      </PageSection>
      <PageSection
        focused={section === "appearance"}
        href={hrefOf({ name: "settings", section: "appearance" })}
        label={textOf("settingsSections.appearance")}
      >
        <AppearanceSection displayToggles={props.displayToggles} language={props.language} layout={props.layout} />
      </PageSection>
      <PageSection
        focused={section === "session"}
        href={hrefOf({ name: "settings", section: "session" })}
        label={textOf("settingsSections.session")}
      >
        <SessionsSection keymap={props.keymap} onLogOut={props.onLogOut} sessionList={props.sessionList} />
      </PageSection>
    </>
  );
}
