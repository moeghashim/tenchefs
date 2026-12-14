import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { inPane, sidebarLink } from "./regions.ts";
import type { Person } from "./people.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

interface Crew {
  readonly channel: string;
  readonly role: string;
  readonly poster: Person;
  readonly member: Person;
}

async function crewOf(): Promise<Crew> {
  const channel = unique("browser-role-suggest");
  const role = `${channel}-crew`;
  const admin = adminClient();
  await admin.createChannel({ name: channel });
  const poster = await newIdentity({ kind: "human", name: `${channel}-poster` });
  const member = await newIdentity({ kind: "human", name: `${channel}-member` });
  await admin.createRole({ name: role });
  await admin.addRoleMember(role, `${channel}-member`);
  return { channel, member, poster, role };
}

async function postedChoosingRole(page: Page, { channel, poster, role }: Crew): Promise<Locator> {
  await logIn({ page, token: poster.token });
  await sidebarLink({ label: `#${channel}`, page }).click();
  const box = page.getByRole("textbox", { exact: true, name: "Message" });
  await box.pressSequentially(`Standup @${channel}-cr`);
  const suggestions = page.getByRole("listbox", { exact: true, name: "Mention suggestions" });
  await suggestions.getByRole("option", { exact: true, name: `${role}, role, 1 member` }).click();
  await page.keyboard.type("in five");
  return box;
}

test("posting a message with a role chosen from the @ suggestions puts it in a member's inbox via that role", async ({
  browser,
  page,
}) => {
  const crew = await crewOf();
  const box = await postedChoosingRole(page, crew);

  await expect(box).toHaveValue(`Standup @${crew.role} in five`);

  await box.press("Enter");

  await expect(inPane(page).getByRole("article").filter({ hasText: "in five" })).toBeVisible();

  const reader = await browser.newPage();
  await logIn({ page: reader, token: crew.member.token, url: "/#/inbox" });

  await expect(inPane(reader).getByText(`Mentioned you via @${crew.role}`, { exact: true })).toBeVisible();

  await reader.close();
});
