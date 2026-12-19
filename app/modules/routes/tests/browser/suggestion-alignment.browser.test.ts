import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { createTestAgent } from "../../../testing/index.ts";
import { inPane } from "./regions.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NONE = 0;

interface Row {
  readonly dot: Locator;
  readonly name: Locator;
}

function presenceListed(answer: unknown): readonly unknown[] {
  if (typeof answer !== "object" || answer === null || !("presence" in answer) || !Array.isArray(answer.presence)) {
    return [];
  }
  return answer.presence;
}

function isNot(name: string): (shown: unknown) => boolean {
  return (shown) => typeof shown !== "object" || shown === null || !("identity" in shown) || shown.identity !== name;
}

async function hidePresenceOf(page: Page, name: string): Promise<void> {
  await page.route("**/v1/presence", async (route) => {
    const response = await route.fetch();
    const answer: unknown = await response.json();
    await route.fulfill({ json: { presence: presenceListed(answer).filter(isNot(name)) }, response });
  });
}

function leftOf(name: Locator): () => Promise<number> {
  return async () => {
    const box = await name.boundingBox();
    if (box === null) {
      return Number.NaN;
    }
    return box.x;
  };
}

async function suggestionsOn(page: Page, typed: string): Promise<Locator> {
  await inPane(page).getByLabel("Message", { exact: true }).pressSequentially(typed);
  return inPane(page).getByRole("listbox", { exact: true, name: "Mention suggestions" });
}

function rowOf(list: Locator, name: string): Row {
  const option = list.getByRole("option").filter({ hasText: `@${name}` });
  return { dot: option.locator("[data-presence]"), name: option.getByText(`@${name}`, { exact: true }) };
}

async function boardWith(page: Page, channel: string): Promise<void> {
  const admin = adminClient();
  await admin.createChannel({ name: channel });
  await createTestAgent({ by: admin, name: `${channel}-agent`, owner: "admin" });
  await newIdentity({ kind: "human", name: `${channel}-person` });
  const { token } = await newIdentity({ kind: "human", name: `${channel}-writer` });
  await hidePresenceOf(page, `${channel}-person`);
  await logIn({ page, token, url: `/#/channels/${channel}` });
}

test("every @ suggestion's name starts at the same x, with or without a presence badge on its avatar", async ({
  page,
}) => {
  const channel = unique("browser-suggestion-alignment");
  await boardWith(page, channel);
  const list = await suggestionsOn(page, `@${channel}-`);
  const withPresence = rowOf(list, `${channel}-agent`);
  const withoutPresence = rowOf(list, `${channel}-person`);

  await expect(withPresence.dot).toBeVisible();
  await expect(withoutPresence.name).toBeVisible();
  await expect(withoutPresence.dot).toHaveCount(NONE);

  const left = await leftOf(withoutPresence.name)();

  await expect.poll(leftOf(withPresence.name)).toBe(left);
});
