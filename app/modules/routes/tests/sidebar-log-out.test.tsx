import { chose, pressed } from "./menus.ts";
import { expect, it, onTestFinished } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import { inSidebar } from "./regions.ts";
import { newIdentity } from "./identities.ts";
import { openAt } from "./render.tsx";

interface OwnNameShown {
  readonly link: HTMLElement;
  readonly calls: () => readonly string[];
}

async function ownName(name: string): Promise<OwnNameShown> {
  const { client } = await newIdentity({ kind: "human", name });
  const calls: string[] = [];
  const counted = {
    ...client,
    logout: async (): ReturnType<typeof client.logout> => {
      calls.push("log out");
      const answer = await client.logout();
      return answer;
    },
  };
  onTestFinished(openAt({ client: counted, hash: "#/people" }));
  await inSidebar().findByRole("button", { name: `@${name} actions` });
  const link = inSidebar().getByRole("link", { name: new RegExp(`^${name}`, "u") });
  return { calls: () => [...calls], link };
}

async function loginShown(): Promise<void> {
  await screen.findByRole("heading", { name: "Log in" });
}

it("the menu on your own name in the sidebar has Log out, which logs out with no question", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { calls, link } = await ownName("web-log-out-menu");
  fireEvent.contextMenu(link);
  const menu = await screen.findByRole("menu", { name: "@web-log-out-menu actions" });
  const { textContent: items } = menu;
  await chose("Log out");
  await loginShown();

  expect(items).toBe("View profileEnterCopy namecLog out");
  expect([calls(), screen.queryByRole("alertdialog")]).toStrictEqual([["log out"], null]);
});

it("its actions button opens the same menu", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { calls } = await ownName("web-log-out-button");
  pressed(() => inSidebar().getByRole("button", { name: "@web-log-out-button actions" }));
  await chose("Log out");
  await loginShown();

  expect(calls()).toStrictEqual(["log out"]);
});

it("delete on your own name does nothing, and the menu's Log out shows no key", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { calls, link } = await ownName("web-log-out-key");
  link.focus();
  const unhandled = fireEvent.keyDown(link, { key: "Delete" });
  fireEvent.contextMenu(link);
  const item = await screen.findByRole("menuitem", { name: "Log out" });

  expect([unhandled, calls(), item.getAttribute("aria-keyshortcuts")]).toStrictEqual([true, [], null]);
});
