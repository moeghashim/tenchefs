/**
 * The pseudo-language, a second language for tests to switch to: the English text with every vowel accented, so text
 * that didn't change language shows at once, and dates and numbers the German way. Its tag is `de-XA`, a region CLDR
 * keeps for pseudo-locales, so a German browser follows it. No shipped build has it: the browser tests' build adds it
 * (`scripts/lib/pseudo-language-plugin.ts`), and a jsdom test gives it to the `language` store it makes.
 */
import type { Language } from "../text/index.ts";

const SLOT = /(?<slot>\{\w+\})/u;
const PLAIN = "AEIOUaeiou";
const ACCENTED = "ÁÉÍÓÚáéíóú";
const VOWEL = /[aeiou]/giu;

function accented(piece: string): string {
  if (SLOT.test(piece)) {
    return piece;
  }
  return piece.replaceAll(VOWEL, (vowel) => ACCENTED.charAt(PLAIN.indexOf(vowel)));
}

function pseudoText(text: string): string {
  return text
    .split(SLOT)
    .map((piece) => accented(piece))
    .join("");
}

/**
 * Makes the pseudo-language from English.
 * @param english English.
 * @returns The pseudo-language, with every key English has.
 */
export function pseudoLanguage(english: Language): Language {
  const entries = Object.entries(english.text).map(
    ([key, shown]: readonly [string, string]) => [key, pseudoText(shown)] as const,
  );
  const text: Language["text"] = Object.fromEntries<string>(entries);
  return { name: "Pseudo", tag: "de-XA", text };
}
