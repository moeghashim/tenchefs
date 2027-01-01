import type { Page } from "@playwright/test";

interface LinkFor {
  readonly page: Page;
  readonly person: string | null;
}

async function withLinkFor({ page, person }: LinkFor): Promise<void> {
  if (person === null) {
    return;
  }
  await page.route("**/v1/login-links/show", async (route) => {
    const response = await page.request.get(`/v1/identities/${person}`);
    await route.fulfill({ response });
  });
}

export { withLinkFor };
