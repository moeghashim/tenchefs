import { expect, it } from "vitest";
import type { Language } from "../../text/index.ts";
import { languages } from "../../text/index.ts";
import { pseudoLanguage } from "../../testing/pseudo-language.ts";

const [ENGLISH] = languages;
const PSEUDO = pseudoLanguage(ENGLISH);

interface Gaps {
  readonly tag: string;
  readonly missing: readonly string[];
  readonly extra: readonly string[];
}

function keysOf({ text }: Language): readonly string[] {
  return Object.keys(text);
}

function keysOnlyIn(language: Language, other: Language): readonly string[] {
  const held = new Set(keysOf(other));
  return keysOf(language).filter((key) => !held.has(key));
}

function gapsIn(language: Language): Gaps {
  return { extra: keysOnlyIn(language, ENGLISH), missing: keysOnlyIn(ENGLISH, language), tag: language.tag };
}

it("every language has each key English has, and none that English lacks", { timeout: 5000 }, () => {
  expect.hasAssertions();

  for (const language of [...languages, PSEUDO]) {
    expect(gapsIn(language)).toStrictEqual({ extra: [], missing: [], tag: language.tag });
  }
});

it("a language that lacks a key, or has one English lacks, is caught by name", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const { "settings.title": _left, ...text } = PSEUDO.text;
  const broken: Language = { ...PSEUDO, text: Object.assign(text, { "settings.gone": "Góné" }) };

  expect(gapsIn(broken)).toStrictEqual({ extra: ["settings.gone"], missing: ["settings.title"], tag: "de-XA" });
});
