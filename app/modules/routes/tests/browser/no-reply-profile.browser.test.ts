import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { test as base, expect } from "@playwright/test";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

const NONE = 0;

interface Reading {
  readonly language: string;
  readonly page: Page;
  readonly profile: string;
}

async function noReplyProfile({ language, page, profile }: Reading): Promise<Locator> {
  const name = unique("browser-no-reply");
  await newIdentity({ kind: "agent", name, owner: "admin" });
  await adminClient().makeNoReply(name);
  const reader = await newIdentity({ kind: "human", name: `${name}-reader` });
  await reader.client.chooseLanguage(language);
  await logIn({ page, token: reader.token, url: `/#/people/${name}` });
  return page.getByRole("complementary", { exact: true, name: profile });
}

test("a no-reply agent's profile tags it a no-reply agent, and its status line says only that it posts", async ({
  page,
}) => {
  const profile = await noReplyProfile({ language: "en", page, profile: "Profile" });
  const heading = profile.getByRole("heading", { level: 3 });

  await expect(heading.getByText("No-reply agent", { exact: true })).toBeVisible();
  await expect(heading.getByText("agent", { exact: true })).toHaveCount(NONE);
  await expect(profile.getByText("Posts only", { exact: true })).toBeVisible();
  await expect(profile.getByText("No-reply: only posts", { exact: true })).toHaveCount(NONE);
});

test("in Simplified Chinese, a no-reply agent's profile has the same tag and status line", async ({ page }) => {
  const profile = await noReplyProfile({ language: "zh-CN", page, profile: "资料" });
  const heading = profile.getByRole("heading", { level: 3 });

  await expect(heading.getByText("不回复智能体", { exact: true })).toBeVisible();
  await expect(heading.getByText("智能体", { exact: true })).toHaveCount(NONE);
  await expect(profile.getByText("只发布消息", { exact: true })).toBeVisible();
  await expect(profile.getByText("不回复：只发布消息", { exact: true })).toHaveCount(NONE);
});
