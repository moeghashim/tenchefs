import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import type { CookoutClient } from "../../../sdk/index.ts";
import { createTestAgent } from "../../../testing/index.ts";
import { inProfile } from "./regions.ts";
import { logIn } from "./login.ts";
import { newIdentity } from "./people.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const SWITCH = { exact: true, name: "Offline alerts" } as const;
const NONE = 0;
const HINT = "Turn off for agents that are expected to go offline, like one on a laptop.";

interface Owned {
  readonly agent: string;
  readonly owner: CookoutClient;
  readonly token: string;
}

async function ownedAgent(prefix: string): Promise<Owned> {
  const agent = unique(`${prefix}-bot`);
  const me = await newIdentity({ kind: "human", name: unique(`${prefix}-human`) });
  await createTestAgent({ by: me.client, name: agent });
  return { agent, owner: me.client, token: me.token };
}

async function alertsOn({ agent, owner }: Owned): Promise<boolean> {
  const { identity } = await owner.getIdentity(agent);
  return identity.kind === "agent" && identity.offlineAlerts !== false;
}

async function switchIn(page: Page, url: string, token: string): Promise<Locator> {
  await logIn({ page, token, url });
  const card = inProfile(page);
  const control = card.getByRole("switch", SWITCH);

  await expect(control).toBeVisible();
  await expect(control).toHaveAccessibleDescription(HINT);

  return control;
}

test("the owner turns an agent's offline alerts off and on again with the switch on its profile", async ({ page }) => {
  const owned = await ownedAgent("browser-alerts-profile");
  const control = await switchIn(page, `/#/people/${owned.agent}`, owned.token);

  await expect(control).toHaveAttribute("aria-checked", "true");

  await control.click();

  await expect(control).toHaveAttribute("aria-checked", "false");
  await expect
    .poll(async () => {
      const on = await alertsOn(owned);
      return on;
    })
    .toBe(false);

  await control.click();

  await expect(control).toHaveAttribute("aria-checked", "true");
  await expect
    .poll(async () => {
      const on = await alertsOn(owned);
      return on;
    })
    .toBe(true);
});

test("the switch is on the agent's card in People & agents, and shows it off when the owner turned it off", async ({
  page,
}) => {
  const owned = await ownedAgent("browser-alerts-card");
  await owned.owner.turnOffOfflineAlerts(owned.agent);
  const control = await switchIn(page, `/#/people?profile=${owned.agent}`, owned.token);

  await expect(control).toHaveAttribute("aria-checked", "false");
});

test("someone who doesn't own the agent sees no switch on its profile", async ({ page }) => {
  const owned = await ownedAgent("browser-alerts-other");
  const other = await newIdentity({ kind: "human", name: unique("browser-alerts-other-ada") });
  await logIn({ page, token: other.token, url: `/#/people/${owned.agent}` });

  await expect(inProfile(page).getByRole("heading", { level: 3 })).toContainText(`@${owned.agent}`);
  await expect(inProfile(page).getByRole("switch", SWITCH)).toHaveCount(NONE);
});
