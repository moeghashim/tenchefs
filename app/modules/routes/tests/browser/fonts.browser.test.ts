import { test as base, expect } from "@playwright/test";
import type { Page } from "@playwright/test";
import { probeFixtures } from "./probe.ts";

const test = base.extend(probeFixtures);

const FAMILIES = [
  { family: "Geist", font: "16px Geist" },
  { family: "Geist Mono", font: '16px "Geist Mono"' },
] as const;

interface FontState {
  readonly checked: boolean;
  readonly faceLoaded: boolean;
}

async function fontStates(page: Page): Promise<readonly FontState[]> {
  const states = await page.evaluate(async (families) => {
    const { fonts } = globalThis.document;
    await Promise.all(
      families.map(async ({ font }) => {
        await fonts.load(font);
      }),
    );
    await fonts.ready;
    const faces = [...fonts];
    return families.map(({ family, font }) => ({
      checked: fonts.check(font),
      faceLoaded: faces.some(
        (face: Readonly<FontFace>) => face.family.replaceAll('"', "") === family && face.status === "loaded",
      ),
    }));
  }, FAMILIES);
  return states;
}

async function fontOrigins(page: Page): Promise<readonly string[]> {
  const origins = await page.evaluate(() =>
    globalThis.performance
      .getEntriesByType("resource")
      .filter(({ name }) => name.endsWith(".woff2"))
      .map(({ name }) => new URL(name).origin),
  );
  return origins;
}

test("the page loads Geist and Geist Mono from the board itself, so they show without being installed", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  const loaded = { checked: true, faceLoaded: true };
  const board = new URL(page.url()).origin;

  expect(await fontStates(page)).toStrictEqual([loaded, loaded]);
  expect(await fontOrigins(page)).toStrictEqual([board, board]);
});
