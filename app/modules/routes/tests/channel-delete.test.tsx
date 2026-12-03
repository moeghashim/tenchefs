import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, waitFor } from "@testing-library/react";
import { inDialog, inPane } from "./regions.ts";
import type { OpenedView } from "./view-opened.ts";
import { openAt } from "./render.tsx";
import { viewOpened } from "./view-opened.ts";

const DELETE = "Delete channel";
const ONE_A_PAGE = 1;
const EVERY_THREAD = 50;
const THREADS = 2;

interface Opening {
  readonly channel: string;
  readonly person: string;
  readonly admin: boolean;
  readonly pageSize: number;
}

interface Opened extends OpenedView {
  readonly person: string;
}

async function listed(channel: string): Promise<boolean> {
  const { channels } = await adminClient().listChannels();
  return channels.some((each) => each.name === channel);
}

async function opened({ admin, channel, pageSize, person }: Opening): Promise<Opened> {
  const { client } = await newIdentity({ kind: "human", name: person });
  if (admin) {
    await adminClient().makeAdmin(person);
  }
  await adminClient().createChannel({ name: channel });
  await Promise.all(
    Array.from({ length: THREADS }, async () => {
      await adminClient().createMessage({ channel, text: "A thread" });
    }),
  );
  const view = await viewOpened({
    client,
    hash: `#/channels/${channel}`,
    open: (opening) => openAt({ ...opening, pageSize }),
    waitingOn: ["listIdentities"],
  });
  return { ...view, person };
}

async function asked(channel: string, body: string): Promise<void> {
  fireEvent.click(await inPane().findByRole("button", { name: DELETE }));
  await inDialog().findByRole("heading", { name: `Delete #${channel}?` });
  await inDialog().findByText(body);
}

it("an admin deletes a channel from its header through the confirmation, and the page goes to the Inbox", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { answered, close } = await opened({
    admin: true,
    channel: "web-gone",
    pageSize: EVERY_THREAD,
    person: "web-gone-admin",
  });
  await asked(
    "web-gone",
    "It has 2 threads, and they're deleted with it. #web-gone and its threads are hidden from everyone, and an admin can restore it with cookout channel restore web-gone.",
  );
  fireEvent.click(inDialog().getByRole("button", { name: DELETE }));
  await answered("deleteChannel");
  await waitFor(() => {
    expect(globalThis.location.hash).toBe("#/inbox");
  });

  await expect(listed("web-gone")).resolves.toBe(false);

  close();
});

it("a refused channel delete says why in the confirmation and deletes nothing", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { answered, close, person } = await opened({
    admin: true,
    channel: "web-gone-refused",
    pageSize: ONE_A_PAGE,
    person: "web-gone-demoted",
  });
  await asked(
    "web-gone-refused",
    "It has more than 1 thread, and they're all deleted with it. #web-gone-refused and its threads are hidden from everyone, and an admin can restore it with cookout channel restore web-gone-refused.",
  );
  await adminClient().removeAdmin(person);
  fireEvent.click(inDialog().getByRole("button", { name: DELETE }));
  await answered("deleteChannel");
  await inDialog().findByRole("alert");
  fireEvent.click(inDialog().getByRole("button", { name: "Cancel" }));

  await expect(listed("web-gone-refused")).resolves.toBe(true);

  close();
});

it("a member sees no Delete channel in the channel header", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close } = await opened({
    admin: false,
    channel: "web-gone-kept",
    pageSize: EVERY_THREAD,
    person: "web-gone-member",
  });
  await inPane().findByRole("button", { name: "Subscribe" });

  expect(inPane().queryByRole("button", { name: DELETE })).toBeNull();

  close();
});
