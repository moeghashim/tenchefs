import { expect, it } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import type { CookoutClient } from "../../sdk/index.ts";
import { inProfile } from "./regions.ts";
import { newIdentity } from "./identities.ts";
import { openedBy } from "./presence.ts";

const SWITCH = { name: "Offline alerts" } as const;

interface Owned {
  readonly agent: string;
  readonly owner: CookoutClient;
}

async function ownedAgent(prefix: string): Promise<Owned> {
  const human = await newIdentity({ kind: "human", name: `${prefix}-owner` });
  await newIdentity({ kind: "agent", name: `${prefix}-bot`, owner: `${prefix}-owner` });
  return { agent: `${prefix}-bot`, owner: human.client };
}

async function alertsOn({ agent, owner }: Owned): Promise<boolean> {
  const { identity } = await owner.getIdentity(agent);
  return identity.kind === "agent" && identity.offlineAlerts !== false;
}

async function switched(): Promise<string | null> {
  const control = await inProfile().findByRole("switch", SWITCH);
  fireEvent.click(control);
  return control.getAttribute("aria-checked");
}

it("the owner's switch turns offline alerts off and on again", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const owned = await ownedAgent("web-alerts-again");
  await openedBy({ client: owned.owner, hash: `#/people/${owned.agent}` });
  await switched();
  await waitFor(async () => {
    await expect(alertsOn(owned)).resolves.toBe(false);
  });
  await switched();

  await waitFor(async () => {
    await expect(alertsOn(owned)).resolves.toBe(true);
  });
});

it("a refused change says why", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const owned = await ownedAgent("web-alerts-refused");
  const refusing: CookoutClient = {
    ...owned.owner,
    turnOffOfflineAlerts: async () => {
      const turned = await owned.owner.turnOffOfflineAlerts("web-alerts-refused-owner");
      return turned;
    },
  };
  await openedBy({ client: refusing, hash: `#/people/${owned.agent}` });
  await switched();
  const alert = await inProfile().findByRole("alert");

  expect(alert.textContent).toBe(
    "Couldn't change offline alerts (identity_kind): web-alerts-refused-owner is a human identity; only an agent has offline alerts.",
  );
});
