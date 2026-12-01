import type { Page } from "@playwright/test";
import type { Screen } from "./screens.ts";

interface ScreenShot {
  readonly file: string;
  readonly page: Page;
  readonly screen: Screen;
  readonly timeout: number;
}

async function shootScreen({ file, page, screen, timeout }: ScreenShot): Promise<void> {
  if (typeof screen.clip === "string") {
    await page.locator(screen.clip).first().screenshot({ path: file, timeout });
    return;
  }
  await page.screenshot({ path: file });
}

export { shootScreen };
