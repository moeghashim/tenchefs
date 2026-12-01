import type { Browser, BrowserContext, Page } from "@playwright/test";
import type { Shot, Theme } from "./screenshots.ts";
import type { DevCookout } from "./dev-cookout.ts";
import type { Lesson } from "./screens.ts";
import { lessonBoard } from "./learn-boards.ts";

type NewPage = (shot: Shot) => Promise<Page>;

interface LoggedIn {
  readonly browser: Browser;
  readonly server: DevCookout;
  readonly theme: Theme;
  readonly token: string;
}

interface LessonPages {
  readonly browser: Browser;
  readonly lesson: Lesson;
  readonly server: DevCookout;
  readonly theme: Theme;
}

const RENDER_MS = 15_000;

async function loggedOut(browser: Browser, server: DevCookout, theme: Theme): Promise<BrowserContext> {
  const url = server.webUrl;
  const context = await browser.newContext({
    baseURL: url,
    storageState: {
      cookies: [],
      origins: [{ localStorage: [{ name: "cookout-theme", value: theme }], origin: url }],
    },
  });
  return context;
}

async function loggedIn({ browser, server, theme, token }: LoggedIn): Promise<BrowserContext> {
  const context = await loggedOut(browser, server, theme);
  const page = await context.newPage();
  await page.request.post("/v1/session", { headers: { authorization: `Bearer ${token}` } });
  await page.goto("/");
  await page.getByRole("link", { exact: true, name: "Settings" }).waitFor({ timeout: RENDER_MS });
  await page.close();
  return context;
}

async function lessonPages({ browser, lesson, server, theme }: LessonPages): Promise<NewPage> {
  const token = await lessonBoard({ lesson, server });
  const ada = await loggedIn({ browser, server, theme, token });
  const nobody = await loggedOut(browser, server, theme);
  return async (shot) => {
    if (shot.screen.loggedOut === true) {
      const page = await nobody.newPage();
      return page;
    }
    const page = await ada.newPage();
    return page;
  };
}

export type { NewPage };
export { lessonPages, loggedIn };
