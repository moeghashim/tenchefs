import { adminClient, anonymousClient, newIdentity } from "./identities.ts";
import { expect, it, onTestFinished } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inPane, inProfile } from "./regions.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { alertSaying } from "./alerts.ts";
import { loginLinkWebPath } from "../../logins/index.ts";
import { openAt } from "./render.tsx";
import { token } from "../../identities/index.ts";

async function openPeople(client: CookoutClient): Promise<void> {
  onTestFinished(openAt({ client, hash: "#/people" }));
  await screen.findByRole("list", { name: "Identities" });
}

async function adminOf(name: string): Promise<CookoutClient> {
  const { client } = await newIdentity({ kind: "human", name });
  await adminClient().makeAdmin(name);
  return client;
}

interface MakingCounted {
  readonly client: CookoutClient;
  readonly made: () => readonly string[];
}

function makeAdminCounted(client: CookoutClient): MakingCounted {
  const made: string[] = [];
  return {
    client: {
      ...client,
      makeAdmin: async (name) => {
        made.push(name);
        const answer = await client.makeAdmin(name);
        return answer;
      },
    },
    made: () => [...made],
  };
}

interface Filling {
  readonly name: string;
  readonly displayName: string;
  readonly admin: boolean;
}

async function personAdded({ admin, displayName, name }: Filling): Promise<HTMLElement> {
  fireEvent.click(await inPane().findByRole("button", { name: "Add person" }));
  const dialog = await screen.findByRole("dialog", { name: "Add person" });
  const form = within(dialog);
  fireEvent.change(form.getByRole("textbox", { name: /^Name/u }), { target: { value: name } });
  fireEvent.change(form.getByRole("textbox", { name: /^Display name/u }), { target: { value: displayName } });
  if (admin) {
    fireEvent.click(form.getByRole("checkbox", { name: "Admin" }));
  }
  fireEvent.click(form.getByRole("button", { name: "Add" }));
  return dialog;
}

async function linkShown(): Promise<string> {
  const { textContent } = await inProfile().findByText(/#\/login-link\/cookout_/u);
  const [, secret = ""] = textContent.split(loginLinkWebPath);
  return secret;
}

it("an admin adds a person, whose login link shows once on their profile and logs them in", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  await openPeople(await adminOf("web-add-viewer"));
  await personAdded({ admin: false, displayName: " Ada L ", name: "web-add-ada" });
  const secret = await linkShown();
  const at = globalThis.location.hash;
  const copyFocused = inProfile().getByRole("button", { name: "Copy link" }) === globalThis.document.activeElement;
  fireEvent.click(inProfile().getByRole("button", { name: "Done" }));
  const { identity } = await anonymousClient().redeemLoginLink(token(secret));

  expect([at, copyFocused, screen.queryByLabelText("Login link")]).toStrictEqual(["#/people/web-add-ada", true, null]);
  expect(identity).toMatchObject({ admin: false, displayName: "Ada L", kind: "human", name: "web-add-ada" });
});

it("with Admin ticked one request creates the person as an admin, and with no display name they have none", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { client, made } = makeAdminCounted(await adminOf("web-add-admin-viewer"));
  await openPeople(client);
  await personAdded({ admin: true, displayName: "", name: "web-add-admin-new" });
  await linkShown();
  const { identities } = await adminClient().listIdentities();
  const added = identities.find((each) => each.name === "web-add-admin-new");

  expect(made()).toStrictEqual([]);
  expect(added).toMatchObject({ admin: true, kind: "human" });
  expect(added).not.toHaveProperty("displayName");
});

it("a taken name is refused in the form, with the server's message and what was typed", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  await openPeople(await adminOf("web-add-taken-viewer"));
  const dialog = await personAdded({ admin: true, displayName: "Twice", name: "web-add-taken-viewer" });
  const alert = await alertSaying("Couldn't add the person (identity_exists): The name web-add-taken-viewer is taken.");
  const form = within(dialog);

  expect([dialog.contains(alert), globalThis.location.hash]).toStrictEqual([true, "#/people"]);
  expect(form.getByRole("textbox", { name: /^Name/u })).toHaveProperty("value", "web-add-taken-viewer");
  expect(form.getByRole("checkbox", { name: "Admin" })).toHaveProperty("checked", true);

  fireEvent.click(form.getByRole("button", { name: "Cancel" }));

  await waitFor(() => {
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

it("someone who isn't an admin sees no Add person, and the server refuses them", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "human", name: "web-add-member" });
  await openPeople(client);
  await inPane().findByRole("link", { name: /^web-add-member/u });

  expect(inPane().queryByRole("button", { name: "Add person" })).toBeNull();
  await expect(client.createIdentity({ kind: "human", name: "web-add-by-member" })).rejects.toMatchObject({
    code: "admin_only",
  });
});
