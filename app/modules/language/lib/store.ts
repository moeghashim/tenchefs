import type { LanguageCalls, LanguageTag } from "../index.ts";
import { languages as shipped, speak } from "../../text/index.ts";
import type { BrowserStorage } from "../../browser-storage/index.ts";
import type { Language } from "../../text/index.ts";
import type { Refusal } from "../../sdk/index.ts";
import { firstMatching } from "./match.ts";
import { isLanguageTag } from "../index.ts";
import { refusalOf } from "../../sdk/index.ts";
import { storageKeys } from "../../browser-storage/index.ts";

interface LanguageState {
  readonly choice: string | null;
  readonly language: Language;
  readonly refusal: Refusal | null;
}

interface LanguageStore {
  readonly languages: readonly Language[];
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => LanguageState;
  readonly read: () => void;
  readonly choose: (choice: string | null) => void;
}

interface LanguageOptions {
  readonly browser: readonly string[];
  readonly calls: LanguageCalls;
  readonly languages?: readonly [Language, ...(readonly Language[])];
  readonly root: Pick<HTMLElement, "setAttribute">;
  readonly storage: BrowserStorage;
}

interface Held extends Pick<LanguageStore, "snapshot" | "subscribe"> {
  readonly chosen: (language: LanguageTag | null) => void;
  readonly refused: (refusal: Refusal) => void;
}

type Turn = (isLatest: () => boolean) => Promise<void>;

const LANGUAGE_KEY = storageKeys.language;
const ONE = 1;

function keep(storage: BrowserStorage, chosen: LanguageTag | null): void {
  if (chosen === null) {
    storage.removeItem(LANGUAGE_KEY);
    return;
  }
  storage.setItem(LANGUAGE_KEY, chosen);
}

function kept(storage: BrowserStorage): LanguageTag | null {
  const stored = storage.getItem(LANGUAGE_KEY) ?? "";
  if (isLanguageTag(stored)) {
    return stored;
  }
  return null;
}

function stateOf({ browser, languages = shipped }: LanguageOptions, chosen: LanguageTag | null): LanguageState {
  const offered = languages.find((language) => language.tag === chosen) ?? null;
  if (offered === null) {
    return { choice: null, language: firstMatching({ languages, wanted: browser }), refusal: null };
  }
  return { choice: offered.tag, language: offered, refusal: null };
}

function isSame(before: LanguageState, next: LanguageState): boolean {
  return before.choice === next.choice && before.language === next.language && before.refusal === next.refusal;
}

function createHeld(options: LanguageOptions): Held {
  const { root, storage } = options;
  const listeners = new Set<() => void>();
  let current = stateOf(options, kept(storage));
  function apply(): void {
    speak(current.language);
    root.setAttribute("lang", current.language.tag);
  }
  function publish(next: LanguageState): void {
    if (isSame(current, next)) {
      return;
    }
    current = next;
    apply();
    for (const listener of listeners) {
      listener();
    }
  }
  apply();
  return {
    chosen: (language) => {
      keep(storage, language);
      publish(stateOf(options, language));
    },
    refused: (refusal) => {
      publish({ ...current, refusal });
    },
    snapshot: () => current,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

async function after(previous: Promise<void>, step: () => Promise<void>): Promise<void> {
  await previous;
  await step();
}

function createTurns(): (turn: Turn) => void {
  let asked = 0;
  let queue = Promise.resolve();
  return (turn) => {
    asked += ONE;
    const mine = asked;
    queue = after(queue, async () => {
      await turn(() => mine === asked);
    });
  };
}

function createLanguage(options: LanguageOptions): LanguageStore {
  const { calls, languages = shipped } = options;
  const { chosen, refused, snapshot, subscribe } = createHeld(options);
  const take = createTurns();
  return {
    choose: (choice) => {
      take(async (isLatest) => {
        try {
          const { language } = await calls.chooseLanguage(choice);
          if (isLatest()) {
            chosen(language);
          }
        } catch (error: unknown) {
          refused(refusalOf(error));
        }
      });
    },
    languages,
    read: () => {
      take(async (isLatest) => {
        const answer = await calls.getLanguage().catch(() => null);
        if (answer !== null && isLatest()) {
          chosen(answer.language);
        }
      });
    },
    snapshot,
    subscribe,
  };
}

export { type LanguageStore, createLanguage };
