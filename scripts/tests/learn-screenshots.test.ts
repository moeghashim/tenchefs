import type { Scenario, Theme, ThemePass } from "../lib/screenshots.ts";
import { expect, it } from "vitest";
import { screenshotOptions, takeScreenshots } from "../lib/screenshots.ts";

const LEARN_SCREENS = screenshotOptions(["--learn"]).screens;
const LEARN_IMAGES = "docs/learn/images";

it("--learn picks the Learn screens, into docs/learn/images unless --out names another folder", {
  timeout: 2000,
}, () => {
  expect.hasAssertions();
  expect([
    screenshotOptions(["--learn"]).out,
    screenshotOptions(["--learn", "--out", "/tmp/shots"]).out,
    LEARN_SCREENS.map((screen) => screen.name),
  ]).toStrictEqual([
    LEARN_IMAGES,
    "/tmp/shots",
    [
      "learn-0-finished-board",
      "learn-1-setup-link",
      "learn-1-approve",
      "learn-1-people",
      "learn-2-new-channel",
      "learn-2-channel",
      "learn-2-reply",
      "learn-2-thread",
      "learn-2-mention",
      "learn-2-closed-thread",
      "learn-2-closed-threads",
    ],
  ]);
});

it("takes each lesson's Learn screens in light only, on a fresh board seeded for that lesson, in their order", {
  timeout: 2000,
}, async () => {
  expect.hasAssertions();

  const log: string[] = [];
  async function freshBoard(theme: Theme, scenario: Scenario): Promise<ThemePass> {
    await Promise.resolve();
    log.push(`seed ${scenario} ${theme}`);
    return {
      moveClock: async (): Promise<void> => {
        await Promise.resolve();
      },
      shoot: async (shot): Promise<void> => {
        await Promise.resolve();
        log.push(`${shot.screen.name}-${shot.theme}`);
      },
      stop: async (): Promise<void> => {
        await Promise.resolve();
        log.push(`stop ${scenario} ${theme}`);
      },
    };
  }
  await takeScreenshots({ freshBoard, screens: LEARN_SCREENS });

  expect(log).toStrictEqual([
    "seed lesson-0 light",
    "learn-0-finished-board-light",
    "stop lesson-0 light",
    "seed lesson-1 light",
    "learn-1-setup-link-light",
    "learn-1-approve-light",
    "learn-1-people-light",
    "stop lesson-1 light",
    "seed lesson-2 light",
    "learn-2-new-channel-light",
    "learn-2-channel-light",
    "learn-2-reply-light",
    "learn-2-thread-light",
    "learn-2-mention-light",
    "learn-2-closed-thread-light",
    "learn-2-closed-threads-light",
    "stop lesson-2 light",
  ]);
});
