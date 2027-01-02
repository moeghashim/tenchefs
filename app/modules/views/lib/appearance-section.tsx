import type { DisplayToggles, LanguageStore, Layout } from "../../layout/index.ts";
import { DisplayToggleList } from "./display-toggle-list.tsx";
import { LanguageChoice } from "./language-choice.tsx";
import type { ReactNode } from "react";
import { ThemeChoice } from "./theme-choice.tsx";

interface AppearanceSectionProps {
  readonly displayToggles: DisplayToggles;
  readonly language: LanguageStore;
  readonly layout: Layout;
}

export function AppearanceSection(props: AppearanceSectionProps): ReactNode {
  return (
    <>
      <ThemeChoice layout={props.layout} />
      <LanguageChoice language={props.language} />
      <DisplayToggleList displayToggles={props.displayToggles} />
    </>
  );
}
