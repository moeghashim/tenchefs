import { landingTarget, useLanding } from "./use-landing.ts";
import { useEffect, useRef, useSyncExternalStore } from "react";
import type { Landing } from "../../landing/index.ts";
import type { LanguageStore } from "../../layout/index.ts";
import type { Session } from "../../board/index.ts";

interface Reading {
  readonly hash: string;
  readonly landing: Landing;
  readonly language: LanguageStore;
  readonly session: Session;
}

function focusedRadio(): string | null {
  const { activeElement } = globalThis.document;
  if (activeElement instanceof HTMLInputElement && activeElement.type === "radio") {
    return `input[type="radio"][value="${activeElement.value}"]`;
  }
  return null;
}

function focusOn(radio: string): void {
  const drawn = globalThis.document.querySelector(radio);
  if (drawn instanceof HTMLInputElement) {
    drawn.focus();
  }
}

function isFocusLost(): boolean {
  const { activeElement, body } = globalThis.document;
  return activeElement === null || activeElement === body;
}

function personOf(state: ReturnType<Session["snapshot"]>): string | null {
  if (state.status === "logged-in") {
    return state.identity.name;
  }
  return null;
}

function useFocusKept({ hash, landing, language }: Omit<Reading, "session">, tag: string): void {
  const radio = useRef<string | null>(null);
  const drawn = useRef(tag);
  useEffect(
    () =>
      language.subscribe(() => {
        radio.current = focusedRadio();
      }),
    [language],
  );
  useEffect(() => {
    if (drawn.current === tag) {
      return;
    }
    drawn.current = tag;
    if (radio.current !== null) {
      focusOn(radio.current);
    } else if (isFocusLost() && !landing.isLanding()) {
      landing.watch(landingTarget(hash));
    }
  }, [hash, landing, tag]);
}

function useLanguageAndLanding({ hash, landing, language, session }: Reading): string {
  useLanding({ hash, landing, session });
  const { tag } = useSyncExternalStore(language.subscribe, language.snapshot).language;
  const person = personOf(useSyncExternalStore(session.subscribe, session.snapshot));
  useEffect(() => {
    if (person !== null) {
      language.read();
    }
  }, [language, person]);
  useFocusKept({ hash, landing, language }, tag);
  return tag;
}

export { useLanguageAndLanding };
