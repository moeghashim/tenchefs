import { anonymousClient, clientWith, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, within } from "@testing-library/react";
import { inDialog, inSettings } from "./regions.ts";
import type { LogOutEverywherePreview } from "../../logins/index.ts";
import { openAt } from "./render.tsx";
import { sessionRow } from "./session-table.ts";

async function withLaptop(prefix: string): Promise<string> {
  const { client, token } = await newIdentity({ kind: "human", name: `${prefix}-human` });
  const started = await anonymousClient().startLogin({ host: `${prefix}-laptop` });
  await client.approveLogin(started.userCode);
  await anonymousClient().collectLogin(started.requestId);
  return token;
}

it("delete on another session's row asks to revoke it", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const token = await withLaptop("web-session-keys-delete");
  const close = openAt({ client: clientWith(token), hash: "#/settings/session" });
  const row = await sessionRow("cookout CLI on web-session-keys-delete-laptop");
  fireEvent.keyDown(within(row).getByRole("button"), { key: "Delete" });
  const question = await inDialog().findByRole("heading", { name: "Revoke web-session-keys-delete-laptop?" });

  expect(question.textContent).toBe("Revoke web-session-keys-delete-laptop?");

  close();
});

it("a Revoke all others preview that finds nothing else says so", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const token = await withLaptop("web-session-keys-nothing");
  const empty = {
    ...clientWith(token),
    previewLogOutEverywhere: async (): Promise<LogOutEverywherePreview> => {
      await Promise.resolve();
      return { willEnd: { agentSessions: 0, joinCodes: 0, sessions: 0 } };
    },
  };
  const close = openAt({ client: empty, hash: "#/settings/session" });
  fireEvent.click(await inSettings().findEnabledButton("Revoke all others"));
  const body = await inDialog().findByText(/stays logged in/u);

  expect(body.textContent).toBe("Nothing else is logged in. This browser stays logged in.");

  close();
});
