import type { Locator, Page } from "@playwright/test";
import { test as base, expect } from "@playwright/test";
import type { CookoutClient } from "../../../sdk/index.ts";
import { inPane } from "./regions.ts";
import { logIn } from "./login.ts";
import { newIdentity } from "./people.ts";
import { probeFixtures } from "./probe.ts";
import { testClient } from "../../../testing/index.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NARROW = { height: 800, width: 360 };
const APPROVE = "💻 Approve from another device";
const NONE = 0;
const ONE = 1;
const FIRST_ROW = 1;

interface Devices {
  readonly laptop: string;
  readonly phone: string;
}

interface Approving {
  readonly anonymous: CookoutClient;
  readonly approver: CookoutClient;
  readonly host: string;
}

async function approvedLogin({ anonymous, approver, host }: Approving): Promise<string> {
  const started = await anonymous.startLogin({ host });
  await approver.approveLogin(started.userCode);
  const collected = await anonymous.collectLogin(started.requestId);
  if (collected.status === "approved") {
    return collected.token;
  }
  throw new Error("The login was not approved.");
}

async function devicesOf(prefix: string, baseURL: string | undefined): Promise<Devices> {
  const anonymous = testClient({ env: {}, url: baseURL ?? "" });
  const { client } = await newIdentity({ kind: "human", name: unique(`${prefix}-human`) });
  const laptop = await approvedLogin({ anonymous, approver: client, host: unique(`${prefix}-laptop`) });
  const fromLaptop = testClient({ token: laptop });
  const phone = await approvedLogin({ anonymous, approver: fromLaptop, host: unique(`${prefix}-phone`) });
  return { laptop, phone };
}

function button(page: Page, name: string): Locator {
  return inPane(page).getByRole("button", { exact: true, name });
}

function inDialog(page: Page): Locator {
  return page.getByRole("alertdialog");
}

function table(page: Page): Locator {
  return inPane(page).getByRole("table", { exact: true, name: "Sessions" });
}

function cliLabel(prefix: string, device: string): string {
  return `cookout CLI on ${unique(`${prefix}-${device}`)}`;
}

function rowOf(page: Page, label: string): Locator {
  return table(page)
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader", { exact: true, name: label }) });
}

function header(page: Page, name: string): Locator {
  return table(page).getByRole("columnheader", { exact: true, name });
}

function countLine(page: Page, text: string): Locator {
  return inPane(page).getByText(text, { exact: true });
}

interface Opening {
  readonly baseURL: string | undefined;
  readonly prefix: string;
}

async function openSessions(page: Page, token: string): Promise<void> {
  await logIn({ page, token, url: "/#/settings/session" });

  await expect(inPane(page).getByRole("heading", { exact: true, level: 2, name: "Sessions" })).toBeVisible();
}

function labelsOf(page: Page, prefix: string): () => Promise<readonly string[]> {
  const devices = new Set([cliLabel(prefix, "laptop"), cliLabel(prefix, "phone")]);
  return async () => {
    const labels = await table(page).getByRole("rowheader").allTextContents();
    return labels.filter((label) => devices.has(label));
  };
}

test("sessions are a table sorted by Last used, newest first, with this browser on top", async ({ baseURL, page }) => {
  const { laptop } = await devicesOf("browser-sessions-default", baseURL);
  await openSessions(page, laptop);

  await expect(rowOf(page, cliLabel("browser-sessions-default", "phone"))).toBeVisible();
  await expect(header(page, "Last used")).toHaveAttribute("aria-sort", "descending");
  await expect(header(page, "Session")).toHaveAttribute("aria-sort", "none");
  await expect(countLine(page, "4 sessions · newest first")).toBeVisible();
  await expect(table(page).getByRole("row").nth(FIRST_ROW).getByText("This browser", { exact: true })).toBeVisible();
});

async function sessionsOf(page: Page, { baseURL, prefix }: Opening): Promise<void> {
  const { laptop } = await devicesOf(prefix, baseURL);
  await openSessions(page, laptop);

  await expect(rowOf(page, cliLabel(prefix, "phone"))).toBeVisible();
}

async function sortedByKeys(page: Page, column: string): Promise<void> {
  await button(page, column).focus();
  await page.keyboard.press("Enter");
}

async function confirmedByKeys(page: Page): Promise<void> {
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
}

test("a header click sorts by its column, and Enter on it from the keyboard reverses it", async ({ baseURL, page }) => {
  const prefix = "browser-sessions-sort";
  await sessionsOf(page, { baseURL, prefix });
  await button(page, "Session").click();

  await expect(header(page, "Session")).toHaveAttribute("aria-sort", "ascending");
  await expect(countLine(page, "4 sessions · by session, A to Z")).toBeVisible();
  await expect.poll(labelsOf(page, prefix)).toStrictEqual([cliLabel(prefix, "laptop"), cliLabel(prefix, "phone")]);

  await sortedByKeys(page, "Session");

  await expect(header(page, "Session")).toHaveAttribute("aria-sort", "descending");
  await expect(header(page, "Last used")).toHaveAttribute("aria-sort", "none");
  await expect.poll(labelsOf(page, prefix)).toStrictEqual([cliLabel(prefix, "phone"), cliLabel(prefix, "laptop")]);
});

async function menuOpenedByKeys(page: Page, prefix: string): Promise<void> {
  await button(page, `Actions for ${cliLabel(prefix, "phone")}`).focus();
  await page.keyboard.press("Enter");
}

test("Revoke in a session's menu, chosen by keyboard, asks first and then ends it", async ({ baseURL, page }) => {
  const prefix = "browser-sessions-revoke";
  await sessionsOf(page, { baseURL, prefix });
  const phone = rowOf(page, cliLabel(prefix, "phone"));
  await menuOpenedByKeys(page, prefix);

  await expect(page.getByRole("menuitem", { exact: true, name: "Revoke" })).toBeFocused();

  await page.keyboard.press("Enter");

  await expect(inDialog(page).getByRole("button", { exact: true, name: "Cancel" })).toBeFocused();

  await confirmedByKeys(page);

  await expect(phone).toHaveCount(NONE);
  await expect(rowOf(page, cliLabel(prefix, "laptop"))).toBeVisible();
});

test("Delete on a session's row asks to revoke it, as its menu's Revoke does", async ({ baseURL, page }) => {
  const prefix = "browser-sessions-delete";
  const { laptop } = await devicesOf(prefix, baseURL);
  await openSessions(page, laptop);
  await button(page, `Actions for ${cliLabel(prefix, "phone")}`).focus();
  await page.keyboard.press("Delete");

  await expect(
    inDialog(page).getByRole("heading", { exact: true, name: `Revoke ${unique(`${prefix}-phone`)}?` }),
  ).toBeVisible();
});

test("Log out in this browser's menu logs it out", async ({ baseURL, page }) => {
  const prefix = "browser-sessions-own";
  const { laptop } = await devicesOf(prefix, baseURL);
  await openSessions(page, laptop);
  await table(page).getByRole("row").nth(FIRST_ROW).getByRole("button").click();
  await page.getByRole("menuitem", { exact: true, name: "Log out" }).click();

  await expect(inPane(page).getByRole("button", { exact: true, name: APPROVE })).toBeVisible();
});

test("Revoke all others asks first and leaves only this browser", async ({ baseURL, page }) => {
  await sessionsOf(page, { baseURL, prefix: "browser-sessions-others" });
  await button(page, "Revoke all others").click();

  await expect(
    inDialog(page).getByText("3 sessions will end. This browser stays logged in.", { exact: true }),
  ).toBeVisible();

  await inDialog(page).getByRole("button", { exact: true, name: "Revoke all others" }).click();

  await expect(countLine(page, "1 session · newest first")).toBeVisible();
  await expect(table(page).getByRole("rowheader")).toHaveCount(ONE);
  await expect(table(page).getByText("This browser", { exact: true })).toBeVisible();
  await expect(button(page, "Revoke all others")).toBeDisabled();
});

async function sidewaysScroll(page: Page): Promise<number> {
  const overflow = await page.evaluate(
    () => globalThis.document.documentElement.scrollWidth - globalThis.document.documentElement.clientWidth,
  );
  return overflow;
}

test("on a narrow screen the table scrolls inside its own box, and the page doesn't scroll sideways", async ({
  baseURL,
  page,
}) => {
  await page.setViewportSize(NARROW);
  const prefix = "browser-sessions-narrow";
  const { laptop } = await devicesOf(prefix, baseURL);
  await openSessions(page, laptop);
  const phone = button(page, `Actions for ${cliLabel(prefix, "phone")}`);
  await phone.scrollIntoViewIfNeeded();

  await expect(phone).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Revoke all others")).toBeVisible();
  await expect(sidewaysScroll(page)).resolves.toBe(NONE);
});
