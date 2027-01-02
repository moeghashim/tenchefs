import { anonymousClient, clientWith, newIdentity } from "./identities.ts";
import { chosenFor, sessionLabels, sessionRow, shownIn, sortOf, sortedBySession } from "./session-table.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { inDialog, inPane, inSettings } from "./regions.ts";
import { APPROVE } from "./approved-login.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { firefoxSession } from "./browser-session.ts";
import { openAt } from "./render.tsx";
import { refusalOf } from "../../sdk/index.ts";

const ONE = 1;

interface Devices {
  readonly human: CookoutClient;
  readonly laptop: string;
  readonly browser: string;
  readonly phone: string;
}

async function approvedLogin(approver: CookoutClient, host: string): Promise<string> {
  const started = await anonymousClient().startLogin({ host });
  await approver.approveLogin(started.userCode);
  const collected = await anonymousClient().collectLogin(started.requestId);
  if (collected.status === "approved") {
    return collected.token;
  }
  return expect.unreachable("The login was not approved.");
}

async function devicesOf(prefix: string): Promise<Devices> {
  const { client: human } = await newIdentity({ kind: "human", name: `${prefix}-human` });
  const laptop = await approvedLogin(human, `${prefix}-laptop`);
  const browser = await approvedLogin(clientWith(laptop), `${prefix}-browser`);
  const phone = await approvedLogin(clientWith(laptop), `${prefix}-phone`);
  return { browser, human, laptop, phone };
}

async function refusalWith(token: string): Promise<string> {
  try {
    await clientWith(token).whoami();
    return "accepted";
  } catch (error: unknown) {
    return refusalOf(error).code;
  }
}

async function openSessions(token: string): Promise<() => void> {
  const close = openAt({ client: clientWith(token), hash: "#/settings/session" });
  await inSettings().findByRole("heading", { level: 2, name: "Sessions" });
  return close;
}

it("settings lists your sessions in a table, newest used first, with kind, times and approver, and marks This browser", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-listed");
  const close = await openSessions(browser);
  await sessionRow("cookout CLI on web-sessions-listed-browser");

  expect([
    shownIn("cookout CLI on web-sessions-listed-browser"),
    shownIn("cookout CLI on web-sessions-listed-laptop"),
    inSettings().getByText(/^\d+ sessions? · /u).textContent,
  ]).toStrictEqual([
    {
      cells: ["cookout CLI on web-sessions-listed-browserThis browser", "CLI", "web-sessions-listed-laptop", ""],
      times: [expect.stringMatching(/ at /u), expect.stringMatching(/ at /u)],
    },
    {
      cells: ["cookout CLI on web-sessions-listed-laptop", "CLI", "Browser", ""],
      times: [expect.stringMatching(/ at /u), expect.stringMatching(/ at /u)],
    },
    "4 sessions · newest first",
  ]);

  close();
});

it("each session says what made it: the browser and OS it signed in from, or the cookout CLI and its host", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const firefox = await firefoxSession("web-sessions-made-human");
  await approvedLogin(clientWith(firefox), "web-sessions-made-laptop");
  const close = await openSessions(firefox);
  await sessionRow("cookout CLI on web-sessions-made-laptop");

  expect([shownIn("Firefox on Linux").cells, shownIn("cookout CLI on web-sessions-made-laptop").cells]).toStrictEqual([
    ["Firefox on LinuxThis browser", "Browser", "—", ""],
    ["cookout CLI on web-sessions-made-laptop", "CLI", "Firefox on Linux", ""],
  ]);

  close();
});

it("a session made by a browser nothing is known of falls back to Browser", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { token } = await newIdentity({ kind: "human", name: "web-sessions-unnamed-human" });
  const close = await openSessions(token);
  await sessionRow("Browser");

  expect(shownIn("Browser").cells).toStrictEqual(["BrowserThis browser", "Browser", "—", ""]);

  close();
});

it("clicking a header sorts by it, again reverses it, and the count line names the sort", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-sorted");
  const close = await openSessions(browser);
  const once = await sortedBySession("web-sessions-sorted");
  fireEvent.click(inSettings().getByRole("button", { name: "Session" }));

  expect([once.labels, sessionLabels("web-sessions-sorted"), once.line, sortOf("Session")]).toStrictEqual([
    [
      "cookout CLI on web-sessions-sorted-browserThis browser",
      "cookout CLI on web-sessions-sorted-laptop",
      "cookout CLI on web-sessions-sorted-phone",
    ],
    [
      "cookout CLI on web-sessions-sorted-phone",
      "cookout CLI on web-sessions-sorted-laptop",
      "cookout CLI on web-sessions-sorted-browserThis browser",
    ],
    "4 sessions · by session, A to Z",
    "descending",
  ]);

  close();
});

it("clicking Made sorts by when each session was made, newest first", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-made-sort");
  const close = await openSessions(browser);
  await sessionRow("cookout CLI on web-sessions-made-sort-phone");
  fireEvent.click(inSettings().getByRole("button", { name: "Made" }));

  expect([sessionLabels("web-sessions-made-sort"), sortOf("Made")]).toStrictEqual([
    [
      "cookout CLI on web-sessions-made-sort-phone",
      "cookout CLI on web-sessions-made-sort-browserThis browser",
      "cookout CLI on web-sessions-made-sort-laptop",
    ],
    "descending",
  ]);

  close();
});

it("revoke in another session's menu asks first, then ends it, and the table shows it gone", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { browser, phone } = await devicesOf("web-sessions-revoke");
  const close = await openSessions(browser);
  await chosenFor({ item: "Revoke", label: "cookout CLI on web-sessions-revoke-phone" });
  const question = await inDialog().findByRole("heading", { name: "Revoke web-sessions-revoke-phone?" });
  fireEvent.click(inDialog().getByRole("button", { name: "Revoke" }));
  await waitFor(() => {
    expect(sessionLabels("web-sessions-revoke-phone")).toStrictEqual([]);
  });

  expect([question.textContent, await refusalWith(phone), await refusalWith(browser)]).toStrictEqual([
    "Revoke web-sessions-revoke-phone?",
    "token_unknown",
    "accepted",
  ]);

  close();
});

async function withAgentSession(prefix: string): Promise<Devices & { readonly agentSession: string }> {
  const devices = await devicesOf(prefix);
  await newIdentity({ kind: "agent", name: `${prefix}-bot`, owner: `${prefix}-human` });
  const { agentSessionToken } = await clientWith(devices.laptop).join({ as: `${prefix}-bot` });
  return { ...devices, agentSession: agentSessionToken };
}

it("revoke all others says what will end, and after confirming only this browser is still logged in", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { agentSession, browser, laptop, phone } = await withAgentSession("web-sessions-everywhere");
  const close = await openSessions(browser);
  fireEvent.click(await inSettings().findEnabledButton("Revoke all others"));
  const body = await inDialog().findByText(/will end/u);
  fireEvent.click(inDialog().getByRole("button", { name: "Revoke all others" }));
  await waitFor(() => {
    expect(sessionLabels("web-sessions-everywhere-")).toHaveLength(ONE);
  });

  expect([
    body.textContent,
    await refusalWith(laptop),
    await refusalWith(phone),
    await refusalWith(agentSession),
    await refusalWith(browser),
    sessionLabels("web-sessions-everywhere-"),
    inSettings().getByRole("button", { name: "Revoke all others" }).hasAttribute("disabled"),
  ]).toStrictEqual([
    "3 sessions and 1 agent session will end. This browser stays logged in.",
    "token_unknown",
    "token_unknown",
    "agent_session_revoked",
    "accepted",
    ["cookout CLI on web-sessions-everywhere-browserThis browser"],
    true,
  ]);

  close();
});

it("revoke all others names only the sessions when no agent is joined", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-only");
  const close = await openSessions(browser);
  fireEvent.click(await inSettings().findEnabledButton("Revoke all others"));
  const body = await inDialog().findByText(/will end/u);

  expect(body.textContent).toBe("3 sessions will end. This browser stays logged in.");

  close();
});

it("log out in this browser's menu logs it out", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-own");
  const close = await openSessions(browser);
  await chosenFor({ item: "Log out", label: "cookout CLI on web-sessions-own-browser" });
  const approve = await inPane().findByRole("button", { name: APPROVE });

  expect(approve.textContent).toBe(APPROVE);

  close();
});

it("a Revoke all others preview that can't be answered says why, with no dialog", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { browser } = await devicesOf("web-sessions-unanswered");
  const refusing = {
    ...clientWith(browser),
    previewLogOutEverywhere: async (): Promise<never> => {
      await Promise.resolve();
      throw new Error("board unavailable");
    },
  };
  const close = openAt({ client: refusing, hash: "#/settings/session" });
  fireEvent.click(await inSettings().findEnabledButton("Revoke all others"));
  const alert = await inSettings().findByRole("alert");

  expect([alert.textContent, screen.queryByRole("alertdialog")]).toStrictEqual([
    "Couldn't do that. Error: board unavailable",
    null,
  ]);

  close();
});

it("with nothing else logged in, Revoke all others can't be pressed", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { token } = await newIdentity({ kind: "human", name: "web-sessions-alone" });
  const close = await openSessions(token);
  await sessionRow("Browser");

  expect(inSettings().getByRole("button", { name: "Revoke all others" }).hasAttribute("disabled")).toBe(true);

  close();
});
