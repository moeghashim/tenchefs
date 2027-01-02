import type { ClockFixtures, ClockOptions, OwnCookout } from "./clock.ts";
import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import { clockFixtures } from "./clock.ts";
import { inPane } from "./regions.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures).extend<ClockFixtures & ClockOptions>(clockFixtures);

const NUDGE = "Quiet for 3 days: close it, or follow up?";
const QUIET_DAYS = 3;
const NONE = 0;
const TITLES = {
  mention: "Ice for the cookout, and who carries it from the van to the tables",
  nudge: "Release notes owner",
} as const;
const TEXTS = {
  mention: "Who brings the ice?",
  nudge: "Who owns the release notes?",
  untitled: "Who brings the buns?",
};

async function seeded(cookout: OwnCookout, channel: string): Promise<string> {
  await cookout.admin.createChannel({ name: channel });
  const reader = await cookout.newIdentity({ kind: "human", name: `${channel}-reader` });
  const { message: started } = await reader.client.createMessage({ channel, text: TEXTS.nudge });
  await reader.client.setThreadTitle(started.id, TITLES.nudge);
  await cookout.daysPass(QUIET_DAYS);
  const { message: mention } = await cookout.admin.createMessage({
    channel,
    text: `@${channel}-reader ${TEXTS.mention}`,
  });
  await cookout.admin.setThreadTitle(mention.id, TITLES.mention);
  await cookout.admin.createChannel({ name: `${channel}-other` });
  await cookout.admin.createMessage({ channel: `${channel}-other`, text: `@${channel}-reader ${TEXTS.untitled}` });
  return reader.token;
}

function rowOf(page: Page, text: string): Locator {
  return inPane(page)
    .getByRole("list", { exact: true, name: "For you" })
    .getByRole("listitem")
    .filter({ hasText: text });
}

interface Placed {
  readonly bold: string;
  readonly order: boolean;
  readonly wraps: boolean;
}

interface Shown {
  readonly title: string;
  readonly action: string;
}

async function placedIn(row: Locator, { action, title }: Shown): Promise<Placed> {
  const heading = row.getByRole("heading", { exact: true, level: 3, name: title });

  await expect(heading).toBeVisible();

  const reason = await row.locator("[data-feed-row]").boundingBox();
  const shown = await heading.boundingBox();
  const author = await row.getByText(action, { exact: true }).boundingBox();
  const look = await heading.evaluate((element: unknown) => {
    if (!(element instanceof HTMLElement)) {
      return { bold: "", wraps: false };
    }
    const style = getComputedStyle(element);
    return { bold: style.fontWeight, wraps: style.whiteSpace === "normal" && style.textOverflow !== "ellipsis" };
  });
  const order =
    reason !== null &&
    shown !== null &&
    author !== null &&
    reason.y + reason.height <= shown.y &&
    shown.y + shown.height <= author.y;
  return { ...look, order };
}

test("For you rows lead with their thread's title, under the reason and above the author", async ({
  ownCookout,
  page,
}) => {
  const channel = unique("browser-for-you-titles");
  const token = await seeded(ownCookout, channel);
  await logIn({ page, token, url: "/#/inbox" });
  const nudge = rowOf(page, NUDGE);
  const mention = rowOf(page, TEXTS.mention);

  const placed = {
    mention: await placedIn(mention, { action: `posted in #${channel}`, title: TITLES.mention }),
    nudge: await placedIn(nudge, { action: `started a thread in #${channel}`, title: TITLES.nudge }),
  };

  expect(placed).toStrictEqual({
    mention: { bold: "600", order: true, wraps: true },
    nudge: { bold: "600", order: true, wraps: true },
  });
  await expect(mention).not.toContainText("re: ");
});

test("an untitled For you row has no heading", async ({ ownCookout, page }) => {
  const token = await seeded(ownCookout, unique("browser-for-you-untitled"));
  await logIn({ page, token, url: "/#/inbox" });
  const untitled = rowOf(page, TEXTS.untitled);

  await expect(untitled).toBeVisible();
  await expect(untitled.getByRole("heading")).toHaveCount(NONE);
});
