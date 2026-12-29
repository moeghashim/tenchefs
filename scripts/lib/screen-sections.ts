import type { Page } from "@playwright/test";
import type { Screen } from "./screens.ts";

const SECTIONS = {
  collapsed: [
    { channels: ["deploys"], collapsed: true, id: 1, name: "Projects" },
    { channels: ["general"], collapsed: true, id: 2, name: "Team" },
  ],
  expanded: [
    { channels: ["deploys"], collapsed: false, id: 1, name: "Projects" },
    { channels: [], collapsed: true, id: 2, name: "Later" },
  ],
} as const;

const MEMBERS = 'nav a[href="#/people"]';

interface Sectioned {
  readonly page: Page;
  readonly sections: keyof typeof SECTIONS | null;
}

interface Dragged {
  readonly page: Page;
  readonly screen: Screen;
  readonly timeout: number;
}

async function dragOnScreen({ page, screen, timeout }: Dragged): Promise<void> {
  if (typeof screen.drag !== "string" || typeof screen.dragOver !== "string") {
    return;
  }
  const target = page.locator(screen.dragOver);
  await target.waitFor({ timeout });
  await page.locator(screen.drag).hover({ timeout });
  await page.mouse.down();
  await page.locator(MEMBERS).hover({ timeout });
  await target.hover({ timeout });
  await page.locator('nav [data-dropping="true"]').waitFor({ timeout });
}

async function withSections({ page, sections }: Sectioned): Promise<void> {
  if (sections === null) {
    return;
  }
  await page.route("**/v1/sections", async (route) => {
    await route.fulfill({ json: { sections: SECTIONS[sections] } });
  });
}

export { dragOnScreen, withSections };
