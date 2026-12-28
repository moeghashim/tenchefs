import type { Page } from "@playwright/test";

const SECTIONS = [
  { channels: ["deploys"], collapsed: false, id: 1, name: "Projects" },
  { channels: [], collapsed: true, id: 2, name: "Later" },
];

interface Sectioned {
  readonly page: Page;
  readonly sections: boolean;
}

export async function withSections({ page, sections }: Sectioned): Promise<void> {
  if (!sections) {
    return;
  }
  await page.route("**/v1/sections", async (route) => {
    await route.fulfill({ json: { sections: SECTIONS } });
  });
}
