import { useCallback, useMemo, useSyncExternalStore } from "react";
import { Alert } from "../../design-system/content.tsx";
import { ChoiceGroup } from "../../design-system/controls.tsx";
import type { LanguageStore } from "../../layout/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

const BROWSER = "browser";

interface LanguageChoiceProps {
  readonly language: LanguageStore;
}

function choiceOf(value: string): string | null {
  if (value === BROWSER) {
    return null;
  }
  return value;
}

export function LanguageChoice(props: LanguageChoiceProps): ReactNode {
  const { choose, languages, snapshot, subscribe } = props.language;
  const { choice, refusal } = useSyncExternalStore(subscribe, snapshot);
  const choices = useMemo(
    () => [
      { label: textOf("languageChoice.browser"), value: BROWSER },
      ...languages.map(({ name, tag }) => ({ label: name, value: tag })),
    ],
    [languages],
  );
  const handleChoose = useCallback(
    (value: string) => {
      choose(choiceOf(value));
    },
    [choose],
  );
  return (
    <>
      <ChoiceGroup
        choices={choices}
        label={textOf("languageChoice.language")}
        onChoose={handleChoose}
        value={choice ?? BROWSER}
      />
      {refusal !== null && (
        <Alert>{textOf("languageChoice.failed", { code: refusal.code, message: refusal.message })}</Alert>
      )}
    </>
  );
}
