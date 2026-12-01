import { LEARN_SCREENS, SCREENS } from "./screens.ts";
import type { Lesson, Screen } from "./screens.ts";
import type { Page } from "@playwright/test";

type Theme = "light" | "dark";

type Scenario = Lesson | "seed";

interface Shot {
  readonly screen: Screen;
  readonly theme: Theme;
}

interface ScreenshotOptions {
  readonly out?: string;
  readonly screens: readonly Screen[];
}

interface Flags {
  readonly learn: boolean;
  readonly only: readonly string[];
  readonly out?: string;
}

interface ThemePass {
  readonly moveClock: (days: number) => Promise<void>;
  readonly shoot: (shot: Shot) => Promise<void>;
  readonly stop: () => Promise<void>;
}

interface TakeScreenshots {
  readonly screens: readonly Screen[];
  readonly freshBoard: (theme: Theme, scenario: Scenario) => Promise<ThemePass>;
}

const THEMES: readonly Theme[] = ["light", "dark"];
const LEARN_THEME: Theme = "light";
const LEARN_FLAG = "--learn";
const LEARN_IMAGES = "docs/learn/images";
const NAMED = [...SCREENS, ...LEARN_SCREENS];

const NONE = 0;
const NOW = 0;

function screenNamed(name: string): Screen {
  const screen = NAMED.find((candidate) => candidate.name === name);
  if (typeof screen !== "object") {
    const names = NAMED.map((candidate) => candidate.name).join(", ");
    throw new Error(`Unknown screen ${name}: pick from ${names}.`);
  }
  return screen;
}

function withFlag(flags: Flags, flag: string, value: string | null): Flags {
  if (flag !== "--only" && flag !== "--out") {
    throw new Error(`Unknown flag ${flag}: use --only <screen>, --out <dir> or ${LEARN_FLAG}.`);
  }
  if (value === null) {
    throw new Error(`${flag} needs a value.`);
  }
  if (flag === "--out") {
    return { ...flags, out: value };
  }
  return { ...flags, only: [...flags.only, screenNamed(value).name] };
}

function flagsOf(args: readonly string[], flags: Flags): Flags {
  const [flag, ...rest] = args;
  if (typeof flag !== "string") {
    return flags;
  }
  if (flag === LEARN_FLAG) {
    return flagsOf(rest, { ...flags, learn: true });
  }
  const [value, ...after] = rest;
  return flagsOf(after, withFlag(flags, flag, value ?? null));
}

function screensNamed({ learn, only }: Flags): readonly Screen[] {
  if (only.length > NONE) {
    return NAMED.filter((screen) => only.includes(screen.name));
  }
  if (learn) {
    return LEARN_SCREENS;
  }
  return SCREENS;
}

function outOf({ learn, out }: Flags): Pick<ScreenshotOptions, "out"> {
  if (typeof out === "string") {
    return { out };
  }
  if (learn) {
    return { out: LEARN_IMAGES };
  }
  return {};
}

function screenshotOptions(args: readonly string[]): ScreenshotOptions {
  const flags = flagsOf(args, { learn: false, only: [] });
  return { ...outOf(flags), screens: screensNamed(flags) };
}

function isLearn(screen: Screen): boolean {
  return LEARN_SCREENS.includes(screen);
}

function shotFile({ screen, theme }: Shot): string {
  if (isLearn(screen)) {
    return `${screen.name}.png`;
  }
  return `${screen.name}-${theme}.png`;
}

function takenIn(screen: Screen, theme: Theme): boolean {
  return !isLearn(screen) || theme === LEARN_THEME;
}

function reasonOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

async function failureOf(shoot: ThemePass["shoot"], shot: Shot): Promise<readonly string[]> {
  try {
    await shoot(shot);
    return [];
  } catch (error) {
    return [`${shot.screen.name}-${shot.theme}: ${reasonOf(error)}`];
  }
}

interface Taking {
  readonly moved: number;
  readonly pass: ThemePass;
}

function daysLaterOf(shot: Shot): number {
  return shot.screen.daysLater ?? NOW;
}

async function failuresOf({ moved, pass }: Taking, shots: readonly Shot[]): Promise<readonly string[]> {
  const [shot, ...rest] = shots;
  if (typeof shot !== "object") {
    return [];
  }
  const daysLater = daysLaterOf(shot);
  if (daysLater > moved) {
    await pass.moveClock(daysLater - moved);
  }
  const failure = await failureOf(pass.shoot, shot);
  return [...failure, ...(await failuresOf({ moved: Math.max(moved, daysLater), pass }, rest))];
}

function scenarioOf(shot: Shot): Scenario {
  return shot.screen.lesson ?? "seed";
}

interface OnBoard {
  readonly scenario: Scenario;
  readonly shots: readonly Shot[];
  readonly theme: Theme;
}

async function boardFailures(
  { freshBoard }: TakeScreenshots,
  { scenario, shots, theme }: OnBoard,
): Promise<readonly string[]> {
  const pass = await freshBoard(theme, scenario);
  try {
    const soonestFirst = shots.toSorted((left, right) => daysLaterOf(left) - daysLaterOf(right));
    const failures = await failuresOf({ moved: NOW, pass }, soonestFirst);
    return failures;
  } finally {
    await pass.stop();
  }
}

interface InTheme {
  readonly shots: readonly Shot[];
  readonly theme: Theme;
}

async function scenarioFailures(
  take: TakeScreenshots,
  { shots, theme }: InTheme,
  scenarios: readonly Scenario[],
): Promise<readonly string[]> {
  const [scenario, ...rest] = scenarios;
  if (typeof scenario !== "string") {
    return [];
  }
  const onBoard = shots.filter((shot) => scenarioOf(shot) === scenario);
  const failures = await boardFailures(take, { scenario, shots: onBoard, theme });
  return [...failures, ...(await scenarioFailures(take, { shots, theme }, rest))];
}

async function passFailures(take: TakeScreenshots, theme: Theme): Promise<readonly string[]> {
  const shots: readonly Shot[] = take.screens
    .filter((screen) => takenIn(screen, theme))
    .map((screen) => ({ screen, theme }));
  const scenarios = [...new Set(shots.map((shot) => scenarioOf(shot)))];
  const failures = await scenarioFailures(take, { shots, theme }, scenarios);
  return failures;
}

async function themeFailures(take: TakeScreenshots, themes: readonly Theme[]): Promise<readonly string[]> {
  const [theme, ...rest] = themes;
  if (typeof theme !== "string") {
    return [];
  }
  const failures = await passFailures(take, theme);
  return [...failures, ...(await themeFailures(take, rest))];
}

async function takeScreenshots(take: TakeScreenshots): Promise<readonly string[]> {
  const failures = await themeFailures(take, THEMES);
  return failures;
}

const PAGE_NONE = 0;
const PAGE_ONE = 1;

interface OlderHistory {
  readonly page: Page;
  readonly history: NonNullable<Screen["history"]>;
}

async function withOlderHistory({ history, page }: OlderHistory): Promise<void> {
  let pages = PAGE_NONE;
  await page.route("**/v1/inbox/history*", async (route) => {
    pages += PAGE_ONE;
    if (history === "loading" && pages > PAGE_ONE) {
      return;
    }
    const response = await route.fetch();
    const body = await response.text();
    await route.fulfill({ body: body.replace('"hasMore":false', '"hasMore":true'), response });
  });
}

export type { Scenario, Shot, Theme, ThemePass };
export type { Screen } from "./screens.ts";
export { screenshotOptions, shotFile, takeScreenshots, withOlderHistory };
