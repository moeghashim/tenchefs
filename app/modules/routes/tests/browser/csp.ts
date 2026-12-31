import type { Page } from "@playwright/test";

async function violationsRecorded(page: Page): Promise<void> {
  await page.addInitScript(() => {
    globalThis.document.addEventListener(
      "securitypolicyviolation",
      ({ blockedURI, effectiveDirective }: Pick<SecurityPolicyViolationEvent, "blockedURI" | "effectiveDirective">) => {
        const { dataset } = globalThis.document.documentElement;
        dataset["violations"] = `${dataset["violations"] ?? ""}${effectiveDirective} ${blockedURI}; `;
      },
    );
  });
}

async function violationsOf(page: Page): Promise<string> {
  const violations = await page.locator("html").getAttribute("data-violations");
  return violations ?? "";
}

export { violationsOf, violationsRecorded };
