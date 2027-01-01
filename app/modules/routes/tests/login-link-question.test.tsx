import { anonymousClient, sessionOf } from "./identities.ts";
import { expect, it, onTestFinished } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { linkOpened, redeemedBy, twoPeople } from "./login-link-person.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { inPane } from "./regions.ts";
import { openAt } from "./render.tsx";
import { unreachableClient } from "../../testing/index.ts";

const EXPIRED = "This login link has expired or was already used";

interface Switching {
  readonly calls: () => readonly string[];
  readonly client: CookoutClient;
}

function switching(client: CookoutClient): Switching {
  const calls: string[] = [];
  return {
    calls: () => [...calls],
    client: {
      ...client,
      logout: async () => {
        calls.push("logged out");
        const answer = await client.logout();
        return answer;
      },
      redeemLoginLink: async (secret) => {
        calls.push("redeemed");
        const answer = await anonymousClient().redeemLoginLink(secret);
        return answer;
      },
    },
  };
}

async function leftForInbox(): Promise<void> {
  await waitFor(() => {
    expect(globalThis.location.hash).toBe("#/inbox");
  });
}

it("a login link for someone else, opened while logged in, asks first, and Stay leaves it to use", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const client = await twoPeople("web-link-stay");
  const { secret, session } = await linkOpened({ client, person: "web-link-stay-them" });
  await inPane().findByText("You're logged in as @web-link-stay-me. Log out and log in as @web-link-stay-them?");
  const stay = inPane().getByRole("button", { name: "Stay" });

  expect(globalThis.document.activeElement).toBe(stay);

  fireEvent.click(stay);

  await leftForInbox();

  expect(session.snapshot()).toMatchObject({ identity: { name: "web-link-stay-me" }, status: "logged-in" });
  await expect(redeemedBy(secret)).resolves.toBe("web-link-stay-them");
});

it("switch logs out, then logs in as the link's person", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { calls, client } = switching(await twoPeople("web-link-switch"));
  const { session } = await linkOpened({ client, person: "web-link-switch-them" });
  fireEvent.click(await inPane().findByRole("button", { name: "Switch" }));

  await leftForInbox();

  expect(calls()).toStrictEqual(["logged out", "redeemed"]);
  expect(session.snapshot()).toMatchObject({ identity: { name: "web-link-switch-them" }, status: "logged-in" });
});

it("switch on a link used since it was asked about says so, and logs nobody out", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { calls, client } = switching(await twoPeople("web-link-late"));
  const { secret, session } = await linkOpened({ client, person: "web-link-late-them" });
  const button = await inPane().findByRole("button", { name: "Switch" });
  await redeemedBy(secret);
  fireEvent.click(button);
  await screen.findByRole("heading", { name: EXPIRED });

  expect(calls()).toStrictEqual([]);
  expect(session.snapshot()).toMatchObject({ identity: { name: "web-link-late-me" }, status: "logged-in" });
});

it("switch that can't log out says why and keeps the link", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const mine = await twoPeople("web-link-stuck");
  const { logout } = unreachableClient({ token: "cookout_any" });
  const { secret, session } = await linkOpened({ client: { ...mine, logout }, person: "web-link-stuck-them" });
  fireEvent.click(await inPane().findByRole("button", { name: "Switch" }));
  await inPane().findByText(/^Couldn't log in \(unreachable\): /u);

  expect(session.snapshot()).toMatchObject({ identity: { name: "web-link-stuck-me" }, status: "logged-in" });
  await expect(redeemedBy(secret)).resolves.toBe("web-link-stuck-them");
});

it("your own login link says you're already logged in, and isn't used up", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const client = await twoPeople("web-link-own");
  const { secret } = await linkOpened({ client, person: "web-link-own-me" });
  await screen.findByRole("heading", { name: "You're already logged in as @web-link-own-me" });
  fireEvent.click(inPane().getByRole("button", { name: "Go to your inbox" }));

  await leftForInbox();

  await expect(redeemedBy(secret)).resolves.toBe("web-link-own-me");
});

it("an expired or used login link opened while logged in shows today's error, and logs nobody out", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const client = await twoPeople("web-link-gone");
  const session = sessionOf(client);
  onTestFinished(openAt({ client, hash: "#/login-link/cookout_not-a-link", session }));
  await screen.findByRole("heading", { name: EXPIRED });

  expect(inPane().getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("#/login");
  expect(session.snapshot()).toMatchObject({ identity: { name: "web-link-gone-me" }, status: "logged-in" });
});
