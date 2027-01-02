import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import { inPane } from "./regions.ts";
import { logIn } from "./login.ts";
import { newIdentity } from "./people.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NONE = 0;
const SETTINGS = "/#/settings/appearance";
const TIMES = {
  chinese: /^\d{1,2}月\d{1,2}日 \d\d:\d\d$/u,
  english: /^\d{1,2} [A-Z][a-z]{2,3}, \d\d:\d\d$/u,
  german: /^\d{1,2}\. [A-Z][a-zä]{2,3}\.?,? \d\d:\d\d$/u,
} as const;

function title(page: Page): Locator {
  return inPane(page).getByRole("heading", { level: 1 });
}

function madeAt(page: Page, language: keyof typeof TIMES): Locator {
  return inPane(page).getByText(TIMES[language], { exact: true }).first();
}

function radio(page: Page, name: string): Locator {
  return inPane(page).getByRole("radio", { exact: true, name });
}

test("choosing a language with the keyboard changes the app's text and dates", async ({ page }) => {
  const { token } = await newIdentity({ kind: "human", name: unique("browser-language") });
  await logIn({ page, token, url: SETTINGS });

  await expect(madeAt(page, "english")).toBeVisible();

  await radio(page, "System").focus();
  await page.keyboard.press("Tab");

  await expect(radio(page, "Browser's language")).toBeFocused();

  await page.keyboard.press("ArrowLeft");

  await expect(title(page)).toHaveText("Séttíngs");
  await expect(madeAt(page, "german")).toBeVisible();
  await expect(madeAt(page, "english")).toHaveCount(NONE);
});

test("a change of language keeps the keyboard on the choice, and says the page's language", async ({ page }) => {
  const { token } = await newIdentity({ kind: "human", name: unique("browser-language-focus") });
  await logIn({ page, token, url: SETTINGS });
  await radio(page, "Browser's language").focus();
  await page.keyboard.press("ArrowLeft");

  await expect(page.locator("html")).toHaveAttribute("lang", "de-XA");
  await expect(radio(page, "Pseudo")).toBeFocused();

  await page.keyboard.press("ArrowLeft");

  await expect(title(page)).toHaveText("设置");
  await expect(radio(page, "简体中文")).toBeFocused();
});

test("a reload opens in the chosen language", async ({ page }) => {
  const { token } = await newIdentity({ kind: "human", name: unique("browser-language-reload") });
  await logIn({ page, token, url: SETTINGS });
  await inPane(page).getByText("Pseudo", { exact: true }).click();

  await expect(title(page)).toHaveText("Séttíngs");

  await page.reload();

  await expect(title(page)).toHaveText("Séttíngs");
  await expect(radio(page, "Pseudo")).toBeChecked();
});

test("a language chosen in another browser shows after logging in, with focus on the page", async ({ page }) => {
  const { client, token } = await newIdentity({ kind: "human", name: unique("browser-language-follows") });
  await client.chooseLanguage("de-XA");
  await logIn({ page, token, url: SETTINGS });

  await expect(title(page)).toHaveText("Séttíngs");
  await expect(radio(page, "Pseudo")).toBeChecked();
  await expect(inPane(page).getByRole("heading", { exact: true, level: 2, name: "Áppéáráncé" })).toBeFocused();
});

test.describe("in a Chinese browser", () => {
  test.use({ locale: "zh-CN" });

  test("the app is in Simplified Chinese, dates included", async ({ page }) => {
    const { token } = await newIdentity({ kind: "human", name: unique("browser-language-chinese") });
    await logIn({ page, token, url: SETTINGS });

    await expect(title(page)).toHaveText("设置");
    await expect(radio(page, "浏览器的语言")).toBeChecked();
    await expect(madeAt(page, "chinese")).toBeVisible();
  });
});

test.describe("in a German browser", () => {
  test.use({ locale: "de-DE" });

  test("the app is in the browser's language until the person picks English", async ({ page }) => {
    const { token } = await newIdentity({ kind: "human", name: unique("browser-language-german") });
    await logIn({ page, token, url: SETTINGS });

    await expect(title(page)).toHaveText("Séttíngs");
    await expect(radio(page, "Brówsér's lángúágé")).toBeChecked();

    await inPane(page).getByText("English", { exact: true }).click();

    await expect(title(page)).toHaveText("Settings");
  });
});
