import { act, screen, waitFor, within } from "@testing-library/react";
import { anonymousClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import type { CookoutClient } from "../../sdk/index.ts";
import type { Language } from "../../text/index.ts";
import type { LanguageStore } from "../../layout/index.ts";
import { browserLanguage } from "./browser-language.ts";
import { languages } from "../../text/index.ts";
import { openAt } from "./render.tsx";
import { pseudoLanguage } from "../../testing/pseudo-language.ts";

const [ENGLISH] = languages;
const PSEUDO = pseudoLanguage(ENGLISH);
const SHOWN = /(?<=>)[^<]+(?=<)|(?<=(?:aria-label|placeholder|title)=")[^"]+/gu;
const SLOT = /\{\w+\}/u;
const SPECIAL = /[$()*+.?[\\\]^{|}]/gu;
const VOWEL = /[aeiou]/iu;
const PERSON_NAMED_ADMIN = "admin";
const ENGLISH_TEXTS = Object.values(ENGLISH.text).map((text) => text.split(SLOT));
const PIECES = new Set(ENGLISH_TEXTS.flatMap((pieces: readonly string[]) => pieces.map((piece) => piece.trim())));
const WHOLE = ENGLISH_TEXTS.filter((pieces: readonly string[]) => pieces.some((piece) => VOWEL.test(piece))).map(
  (pieces: readonly string[]) =>
    new RegExp(`^${pieces.map((piece) => piece.replaceAll(SPECIAL, String.raw`\$&`)).join(".+")}$`, "u"),
);

function pageLanguage(): string | null {
  return globalThis.document.documentElement.getAttribute("lang");
}

function textsOnPage(): readonly string[] {
  return globalThis.document.body.innerHTML.match(SHOWN) ?? [];
}

function isWholeEnglish(shown: string): boolean {
  for (const whole of WHOLE) {
    if (whole.test(shown)) {
      return true;
    }
  }
  return false;
}

function isEnglish(text: string): boolean {
  const shown = text.trim();
  return VOWEL.test(shown) && shown !== PERSON_NAMED_ADMIN && (PIECES.has(shown) || isWholeEnglish(shown));
}

function leftInEnglish(): readonly string[] {
  return textsOnPage().filter((text) => isEnglish(text));
}

async function choose(name: string): Promise<void> {
  const group = await screen.findByRole("radiogroup", { name: /^L[aá]ng/u });
  act(() => {
    within(group).getByRole<HTMLInputElement>("radio", { name }).click();
  });
}

async function speaking(tag: string): Promise<void> {
  await waitFor(() => {
    expect(pageLanguage()).toBe(tag);
  });
}

interface Opened {
  readonly name: string;
  readonly added?: readonly Language[];
  readonly browser?: readonly string[];
}

async function settingsFor({ name, ...opening }: Opened): Promise<void> {
  const { client } = await newIdentity({ kind: "human", name });
  openAt({ client, hash: "#/settings", language: browserLanguage({ added: [PSEUDO], ...opening }) });
}

it.each([
  ["its tag", "de-XA", "web-language-tag"],
  ["its language and script", "de-AT", "web-language-script"],
])(
  "the app follows the first of the browser's languages it has, by %s",
  { timeout: 5000 },
  async (_by, asked, name) => {
    expect.hasAssertions();

    await settingsFor({ browser: ["fr-FR", asked, "en"], name });
    await screen.findByRole("heading", { level: 1, name: "Séttíngs" });

    expect(pageLanguage()).toBe("de-XA");
  },
);

it.each([
  ["zh-CN", "web-language-chinese"],
  ["zh-SG", "web-language-singapore"],
  ["zh-Hans-HK", "web-language-hans"],
])("a browser in %s, which is Simplified Chinese, gets it", { timeout: 5000 }, async (asked, name) => {
  expect.hasAssertions();

  await settingsFor({ browser: [asked, "en"], name });
  await screen.findByRole("heading", { level: 1, name: "设置" });

  expect(pageLanguage()).toBe("zh-CN");
});

it.each([
  ["fr-FR", "web-language-french"],
  ["zh-TW", "web-language-taiwan"],
  ["not a tag", "web-language-malformed"],
  ["sr-Latn", "web-language-serbian"],
])("a browser in %s, which the app lacks, gets English", { timeout: 5000 }, async (asked, name) => {
  expect.hasAssertions();

  await settingsFor({ browser: [asked], name });
  await screen.findByRole("heading", { level: 1, name: "Settings" });

  expect(pageLanguage()).toBe("en");
});

async function radiosIn(name: string): Promise<readonly (readonly [string, boolean])[]> {
  const group = await screen.findByRole("radiogroup", { name });
  const shown: (readonly [string, boolean])[] = [];
  for (const radio of within(group).getAllByRole("radio")) {
    shown.push([radio.getAttribute("value") ?? "", radio.matches(":checked")]);
  }
  return shown;
}

it("settings offers the browser's language, the default, and each language the app has", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await settingsFor({ added: [], name: "web-language-offers" });
  const shown = await radiosIn("Language");

  expect(shown).toStrictEqual([
    ["browser", true],
    ["en", false],
    ["zh-CN", false],
  ]);
});

function opensIn(client: CookoutClient): () => void {
  globalThis.localStorage.clear();
  return openAt({ client, hash: "#/settings", language: browserLanguage({ added: [PSEUDO], calls: client }) });
}

it("a language chosen in one browser is the one the person reads in another", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "human", name: "web-language-kept" });
  const close = opensIn(client);
  await choose("Pseudo");
  await speaking("de-XA");
  close();
  opensIn(client);
  await speaking("de-XA");

  await expect(client.getLanguage()).resolves.toStrictEqual({ language: "de-XA" });
});

it("choosing a language keeps focus on the choice, though the page is drawn again", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "human", name: "web-language-focus" });
  opensIn(client);
  const before = await screen.findByRole("radio", { name: "Pseudo" });
  before.focus();
  await choose("Pseudo");
  await speaking("de-XA");
  const after = await screen.findByRole("radio", { name: "Pseudo" });

  expect(after).not.toBe(before);
  expect(globalThis.document.activeElement).toBe(after);
});

it("choosing the browser's language goes back to following it", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "human", name: "web-language-back" });
  await client.chooseLanguage("de-XA");
  opensIn(client);
  await speaking("de-XA");
  await choose("Brówsér's lángúágé");
  await speaking("en");

  await expect(client.getLanguage()).resolves.toStrictEqual({ language: null });
});

it("a language kept in this browser shows before the server answers", { timeout: 5000 }, () => {
  expect.hasAssertions();

  globalThis.localStorage.setItem("cookout-language", "de-XA");

  expect(browserLanguage({ added: [PSEUDO] }).snapshot()).toMatchObject({ choice: "de-XA", language: PSEUDO });
});

it("a choice the server refuses changes nothing and says why", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "human", name: "web-language-refused" });
  const calls = { chooseLanguage: anonymousClient().chooseLanguage, getLanguage: client.getLanguage };
  openAt({ client, hash: "#/settings", language: browserLanguage({ added: [PSEUDO], calls }) });
  await choose("Pseudo");
  await screen.findByText(/^Couldn't save the language \(token_missing\)/u);

  expect(pageLanguage()).toBe("en");
  expect(screen.getByRole<HTMLInputElement>("radio", { name: "Browser's language" }).checked).toBe(true);
});

it("a key a language lacks shows the English", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const partial = { ...PSEUDO, text: { "settingsSections.you": "Kónto" } };
  await settingsFor({ added: [partial], browser: ["de"], name: "web-language-missing" });
  await screen.findByRole("heading", { level: 2, name: "Kónto" });

  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Settings");
});

async function openedAt(hash: string, name: string): Promise<LanguageStore> {
  const { client } = await newIdentity({ kind: "human", name });
  await client.createChannel({ name });
  await client.createMessage({ channel: name, text: "Hmm" });
  const language = browserLanguage({ added: [PSEUDO], calls: client });
  openAt({ client, hash, language });
  await screen.findByRole("heading", { level: 1 });
  return language;
}

it.each([
  ["the Inbox", "#/inbox", "wb-lng-nbx"],
  ["a channel", "#/channels/wb-lng-chn", "wb-lng-chn"],
  ["People", "#/people", "wb-lng-ppl"],
  ["Agents", "#/agents", "wb-lng-gnt"],
  ["Roles", "#/roles", "wb-lng-rls"],
  ["Settings", "#/settings", "wb-lng-stt"],
])("changing the language changes every string already drawn on %s", { timeout: 5000 }, async (_page, hash, name) => {
  expect.hasAssertions();

  const language = await openedAt(hash, name);
  act(() => {
    language.choose("de-XA");
  });
  await speaking("de-XA");

  await waitFor(() => {
    expect(leftInEnglish()).toStrictEqual([]);
  });
});
