import type { LanguageCalls, LanguageResponse } from "../../language/index.ts";
import { languages, speak } from "../../text/index.ts";
import type { Language } from "../../text/index.ts";
import type { LanguageStore } from "../../layout/index.ts";
import { createLanguage } from "../../layout/index.ts";
import { onTestFinished } from "vitest";

interface LanguageOpening {
  readonly browser?: readonly string[];
  readonly calls?: LanguageCalls;
  readonly added?: readonly Language[];
}

const [ENGLISH] = languages;

async function noChoice(): Promise<LanguageResponse> {
  const answer = await Promise.resolve({ language: null });
  return answer;
}

const unchosen: LanguageCalls = { chooseLanguage: noChoice, getLanguage: noChoice };

export function browserLanguage(opening: LanguageOpening = {}): LanguageStore {
  onTestFinished(() => {
    speak(ENGLISH);
  });
  return createLanguage({
    browser: opening.browser ?? globalThis.navigator.languages,
    calls: opening.calls ?? unchosen,
    languages: [...languages, ...(opening.added ?? [])],
    root: globalThis.document.documentElement,
    storage: globalThis.localStorage,
  });
}
