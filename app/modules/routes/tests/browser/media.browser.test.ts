import type { Locator, Page, Response } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { clipWebm, toneWav } from "../../../testing/index.ts";
import { expect, test } from "@playwright/test";
import { violationsOf, violationsRecorded } from "./csp.ts";
import { inPane } from "./regions.ts";
import { logInToChannels } from "./login.ts";
import { unique } from "./names.ts";

const NOTHING = 0;
const CLIP_WIDTH = 480;
const PARTIAL_CONTENT = 206;
const TEXT = "The demo, and how it sounds";

interface Players {
  readonly audio: Locator;
  readonly message: Locator;
  readonly video: Locator;
}

async function openPlayers(page: Page, channel: string): Promise<Players> {
  await adminClient().createChannel({ name: channel });
  const poster = await newIdentity({ kind: "human", name: `${channel}-ann` });
  await poster.client.createMessage({
    attachments: [
      { bytes: clipWebm(), name: "demo.webm" },
      { bytes: toneWav(), name: "tone.wav" },
    ],
    channel,
    text: TEXT,
  });
  await logInToChannels({ page, token: poster.token });
  await page.goto(`/#/channels/${channel}`);
  const message = inPane(page).getByRole("article").filter({ hasText: TEXT });
  return { audio: message.locator("audio"), message, video: message.locator("video") };
}

function threadPanel(page: Page): Locator {
  return page.getByRole("complementary", { exact: true, name: "Thread" });
}

function isRangeOfAsset(response: Response): boolean {
  return response.url().includes("/v1/assets/") && response.status() === PARTIAL_CONTENT;
}

test("a video and an audio file load inline by Range under the live CSP, which blocks nothing", async ({ page }) => {
  await violationsRecorded(page);
  const ranged = page.waitForResponse(isRangeOfAsset);
  const { audio, video } = await openPlayers(page, unique("browser-media-load"));

  await expect(video).toHaveJSProperty("videoWidth", CLIP_WIDTH);
  await expect(audio).not.toHaveJSProperty("readyState", NOTHING);

  const { "accept-ranges": accepted } = await ranged.then((response) => response.headers());

  expect([accepted, await violationsOf(page)]).toStrictEqual(["bytes", ""]);
});

test("a video and an audio file wait to be played, each with a download link beside it", async ({ page }) => {
  const { audio, message, video } = await openPlayers(page, unique("browser-media-wait"));

  await expect(video).toHaveJSProperty("videoWidth", CLIP_WIDTH);
  await expect(video).toHaveJSProperty("paused", true);
  await expect(audio).toHaveJSProperty("paused", true);
  await expect(message.getByRole("link", { exact: true, name: "demo.webm 4.2 KB" })).toBeVisible();
  await expect(message.getByRole("link", { exact: true, name: "tone.wav 16 KB" })).toBeVisible();
});

test("a focused video takes the right arrow to seek, and its message takes it to open the thread", async ({ page }) => {
  const { message, video } = await openPlayers(page, unique("browser-media-seek"));

  await expect(video).toHaveJSProperty("videoWidth", CLIP_WIDTH);

  await video.press("ArrowRight");

  await expect(video).not.toHaveJSProperty("currentTime", NOTHING);
  await expect(threadPanel(page)).toBeHidden();

  await message.press("ArrowRight");

  await expect(threadPanel(page)).toBeVisible();
});

test("a focused video takes Space to play", async ({ page }) => {
  const { video } = await openPlayers(page, unique("browser-media-play"));

  await expect(video).toHaveJSProperty("videoWidth", CLIP_WIDTH);
  await expect(video).toHaveJSProperty("played.length", NOTHING);

  await video.press("Space");

  await expect(video).not.toHaveJSProperty("played.length", NOTHING);
});
