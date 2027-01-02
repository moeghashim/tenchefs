import type { Board, DevCookout } from "./lib/seeded-board.ts";
import type { Browser, Page } from "@playwright/test";
import { DROPPED_AGENT, seededBoard, startScreenCookout } from "./lib/seeded-board.ts";
import type { Scenario, Screen, Shot, Theme, ThemePass } from "./lib/screenshots.ts";
import {
  attachScreenFiles,
  dragOnScreen,
  setScreenPresences,
  shootScreen,
  titleScreenThread,
  withSections,
} from "./lib/screen-triggers.ts";
import { clipWebm, hillsPng, moveClockForward, toneWav } from "../app/modules/testing/index.ts";
import { lessonPages, loggedIn } from "./lib/screen-logins.ts";
import { mkdirSync, mkdtempSync } from "node:fs";
import { screenshotOptions, shotFile, takeScreenshots, withOlderHistory } from "./lib/screenshots.ts";
import type { NewPage } from "./lib/screen-logins.ts";
import { chromium } from "@playwright/test";
import path from "node:path";
import { tmpdir } from "node:os";
import { withLinkFor } from "./lib/screen-link.ts";

type Login = "admin" | "member";

const ARGUMENTS_FROM = 2;
const EXIT_FAILURE = 1;
const NONE = 0;
const RENDER_MS = 15_000;
const WIDE = { height: 800, width: 1280 };
const NARROW = { height: 900, width: 600 };

function viewportOf(shot: Shot): typeof WIDE {
  if (shot.screen.narrow === true) {
    return NARROW;
  }
  return WIDE;
}

async function fillAll(page: Page, fills: Required<Screen>["fill"]): Promise<void> {
  const [first = null, ...rest] = fills;
  if (first === null) {
    return;
  }
  const [label, value] = first;
  await page.getByLabel(label, { exact: true }).fill(value, { timeout: RENDER_MS });
  await fillAll(page, rest);
}

async function sendAndFill(page: Page, screen: Screen): Promise<void> {
  if (typeof screen.send === "string") {
    const box = page.getByLabel("Message", { exact: true });
    await box.fill(screen.send, { timeout: RENDER_MS });
    await box.press("Enter");
  }
  await fillAll(page, screen.fill ?? []);
}

async function interact(page: Page, shot: Shot): Promise<void> {
  if (typeof shot.screen.focus === "string") {
    await page.locator(shot.screen.focus).first().focus({ timeout: RENDER_MS });
  }
  if (typeof shot.screen.press === "string") {
    await page.keyboard.press(shot.screen.press);
  }
  if (typeof shot.screen.click === "string") {
    const scope = page.locator(shot.screen.clickIn ?? "body");
    await scope.getByRole("button", { exact: true, name: shot.screen.click }).click({ timeout: RENDER_MS });
  }
  await dragOnScreen({ page, screen: shot.screen, timeout: RENDER_MS });
  await sendAndFill(page, shot.screen);
  await attachScreenFiles({ image: hillsPng(), page, screen: shot.screen, timeout: RENDER_MS });
}

async function sized(page: Page, shot: Shot): Promise<void> {
  await withLinkFor({ page, person: shot.screen.linkFor ?? null });
  await page.setViewportSize(viewportOf(shot));
  await withSections({ page, sections: shot.screen.sections ?? null });
}

async function speakChosen(page: Page, shot: Shot): Promise<void> {
  if (typeof shot.screen.language === "string") {
    const language = JSON.stringify({ language: shot.screen.language });
    await page.route("**/v1/language", async (route) => {
      await route.fulfill({ body: language, contentType: "application/json" });
    });
  }
}

async function answerFor(page: Page, shot: Shot): Promise<void> {
  if (typeof shot.screen.history === "string") {
    await withOlderHistory({ history: shot.screen.history, page });
  }
  if (shot.screen.noPresence === true) {
    await page.route("**/v1/presence*", async (route) => {
      await route.abort();
    });
  }
  await speakChosen(page, shot);
  if (shot.screen.liveDown === true) {
    await page.route("**/v1/events?*", async (route) => {
      await route.abort();
    });
  }
}

async function render(page: Page, shot: Shot): Promise<void> {
  await sized(page, shot);
  await answerFor(page, shot);
  await page.goto(`/${shot.screen.hash}`);
  await interact(page, shot);
  await page.getByText(shot.screen.text).first().waitFor({ timeout: RENDER_MS });
}

function errorsOn(page: Page): readonly string[] {
  const errors: string[] = [];
  page.on("pageerror", ({ message }: Readonly<Error>) => {
    errors.push(message);
  });
  return errors;
}

async function screenshot(page: Page, shot: Shot, out: string): Promise<void> {
  const errors = errorsOn(page);
  try {
    await render(page, shot);
    await shootScreen({ file: path.join(out, shotFile(shot)), page, screen: shot.screen, timeout: RENDER_MS });
  } finally {
    await page.close();
  }
  if (errors.length > NONE) {
    throw new Error(`the page threw: ${errors.join("; ")}`);
  }
}

function loginOf(shot: Shot): Login {
  if (shot.screen.admin === true) {
    return "admin";
  }
  return "member";
}

function shooter(newPage: NewPage, out: string): (shot: Shot) => Promise<void> {
  return async (shot) => {
    await screenshot(await newPage(shot), shot, out);
  };
}

function boardFor(board: Board, login: Login): Board {
  if (login === "admin") {
    return { ...board, token: board.server.adminSession };
  }
  return board;
}

async function loggedInBoth(browser: Browser, board: Board, theme: Theme): Promise<NewPage> {
  const admin = await loggedIn({ browser, theme, ...boardFor(board, "admin") });
  const member = await loggedIn({ browser, theme, ...board });
  return async (shot) => {
    const login = loginOf(shot);
    if (typeof shot.screen.daysLater === "number") {
      const fresh = await loggedIn({ browser, theme, ...boardFor(board, login) });
      const page = await fresh.newPage();
      return page;
    }
    const page = await { admin, member }[login].newPage();
    return page;
  };
}

function report(failures: readonly string[], out: string): void {
  for (const failure of failures) {
    console.error(failure);
  }
  console.log(out);
  if (failures.length > NONE) {
    process.exitCode = EXIT_FAILURE;
  }
}

async function prepared(server: DevCookout): Promise<Board> {
  const board = seededBoard(server);
  const { adminSession, url } = server;
  await titleScreenThread({ thread: board.titled, token: board.token, url });
  await setScreenPresences({
    adminSession,
    clip: clipWebm(),
    dropped: DROPPED_AGENT,
    droppedToken: board.dropped,
    image: hillsPng(),
    ownerToken: board.owner,
    tone: toneWav(),
    url,
  });
  return board;
}

function clockMover(clockUrl: string): ThemePass["moveClock"] {
  return async (days) => {
    await moveClockForward({ clockUrl, days });
  };
}

interface Pages {
  readonly browser: Browser;
  readonly scenario: Scenario;
  readonly server: DevCookout;
  readonly theme: Theme;
}

async function pagesFor({ browser, scenario, server, theme }: Pages): Promise<NewPage> {
  if (scenario === "seed") {
    const newPage = await loggedInBoth(browser, await prepared(server), theme);
    return newPage;
  }
  const newPage = await lessonPages({ browser, lesson: scenario, server, theme });
  return newPage;
}

function freshBoards(browser: Browser, out: string): (theme: Theme, scenario: Scenario) => Promise<ThemePass> {
  return async (theme, scenario) => {
    const server = await startScreenCookout();
    try {
      const newPage = await pagesFor({ browser, scenario, server, theme });
      return { moveClock: clockMover(server.clockUrl), shoot: shooter(newPage, out), stop: server.stop };
    } catch (error) {
      await server.stop();
      throw error;
    }
  };
}

async function shootFreshBoards(screens: readonly Screen[], out: string): Promise<readonly string[]> {
  const browser = await chromium.launch();
  try {
    const failures = await takeScreenshots({ freshBoard: freshBoards(browser, out), screens });
    return failures;
  } finally {
    await browser.close();
  }
}

async function main(): Promise<void> {
  const options = screenshotOptions(process.argv.slice(ARGUMENTS_FROM));
  const out = options.out ?? mkdtempSync(path.join(tmpdir(), "cookout-screenshots-"));
  mkdirSync(out, { recursive: true });
  report(await shootFreshBoards(options.screens, out), out);
}

await main();
