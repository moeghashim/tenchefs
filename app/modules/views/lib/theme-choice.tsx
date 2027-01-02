import type { Layout, ThemeChoice as Theme } from "../../layout/index.ts";
import { useCallback, useMemo, useSyncExternalStore } from "react";
import { ChoiceGroup } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { themeChoices } from "../../layout/index.ts";

const THEMES = [
  { label: "themeChoice.system", value: "system" },
  { label: "themeChoice.light", value: "light" },
  { label: "themeChoice.dark", value: "dark" },
] as const;

interface ThemeChoiceProps {
  readonly layout: Layout;
}

function themesOf(value: string): readonly Theme[] {
  return themeChoices.filter((choice) => choice === value);
}

export function ThemeChoice(props: ThemeChoiceProps): ReactNode {
  const choices = useMemo(() => THEMES.map(({ label, value }) => ({ label: textOf(label), value })), []);
  const { layout } = props;
  const state = useSyncExternalStore(layout.subscribe, layout.snapshot);
  const handleChoose = useCallback(
    (value: string) => {
      for (const theme of themesOf(value)) {
        layout.chooseTheme(theme);
      }
    },
    [layout],
  );
  return (
    <ChoiceGroup choices={choices} label={textOf("themeChoice.theme")} onChoose={handleChoose} value={state.theme} />
  );
}
