import { INBOX, focusedHref, narrowWindow, pressed, rowAddresses, threadsWithReplies } from "./inbox-keys.ts";
import { expect, it } from "vitest";
import { inConversation, inThread } from "./regions.ts";
import { screen, waitFor } from "@testing-library/react";
import { historyCounted } from "./earlier-history.ts";
import { newIdentity } from "./identities.ts";
import { openWithClockStopped } from "./clock.ts";

const NONE = 0;
const THREE = 3;
const TWO = 2;
const ONE = 1;

it("j and k (or the down and up arrows) step through the rows, from the first with nothing selected, stopping at the ends", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const { reader } = await threadsWithReplies({ channel: "web-inbox-keys-steps", read: THREE, unread: NONE });
  const unmount = openWithClockStopped({ client: reader, hash: INBOX });
  const [first = "", second = "", third = ""] = await rowAddresses({ count: THREE, label: "Earlier" });
  const lettered = [pressed("k"), pressed("j"), focusedHref(), pressed("j"), pressed("k")];
  const arrowed = [pressed("ArrowDown"), pressed("ArrowDown"), pressed("ArrowDown"), pressed("ArrowUp")];
  const ends = [pressed("j"), pressed("j"), pressed("k"), pressed("k"), pressed("k")];

  expect([lettered, arrowed, ends]).toStrictEqual([
    [INBOX, first, first, second, first],
    [second, third, third, second],
    [third, third, second, first, first],
  ]);

  unmount();
});

it("j or ↓ on the last Earlier row read so far reads the next page and moves on to the row after", {
  timeout: 8000,
}, async () => {
  expect.hasAssertions();

  const channel = "web-inbox-keys-more";
  const { parents, reader } = await threadsWithReplies({ channel, read: THREE, unread: NONE });
  const [, second = ""] = parents.map((parent) => `#/inbox/${channel}/${String(parent.id)}/`);
  const unmount = openWithClockStopped({ client: reader, hash: INBOX, pageSize: ONE });
  const [first = ""] = await rowAddresses({ count: ONE, label: "Earlier" });
  const stepped = [pressed("j"), pressed("ArrowDown"), focusedHref()];
  const moved = await waitFor(() => {
    expect(focusedHref()).not.toBe(first);

    return [focusedHref(), globalThis.location.hash];
  });

  expect([stepped, moved.map((href) => String(href).startsWith(second))]).toStrictEqual([
    [first, first, first],
    [true, true],
  ]);

  unmount();
});

it("↓ twice on the last Earlier row, before its next page comes, reads that page once", { timeout: 8000 }, async () => {
  expect.hasAssertions();

  const { reader } = await threadsWithReplies({ channel: "web-inbox-keys-more-once", read: TWO, unread: NONE });
  const history = historyCounted(reader);
  const unmount = openWithClockStopped({ client: history.client, hash: INBOX, pageSize: ONE });
  const [first = ""] = await rowAddresses({ count: ONE, label: "Earlier" });
  const keys = [pressed("j"), pressed("ArrowDown"), pressed("ArrowDown")];
  await waitFor(() => {
    expect(focusedHref()).not.toBe(first);
  });

  expect([keys.length, history.asked()]).toStrictEqual([THREE, TWO]);

  unmount();
});

it("j moves from the last Activity row to the first Earlier row", { timeout: 8000 }, async () => {
  expect.hasAssertions();

  const { reader } = await threadsWithReplies({ channel: "web-inbox-keys-sections", read: TWO, unread: ONE });
  const unmount = openWithClockStopped({ client: reader, hash: INBOX });
  const [activity = ""] = await rowAddresses({ count: ONE, label: "Activity" });
  const [earlier = ""] = await rowAddresses({ count: TWO, label: "Earlier" });

  expect([pressed("j"), pressed("j"), focusedHref()]).toStrictEqual([activity, earlier, earlier]);

  unmount();
});

it("o opens the selected row's thread", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { channel, parents, reader } = await threadsWithReplies({
    channel: "web-inbox-keys-open",
    read: ONE,
    unread: NONE,
  });
  const unmount = openWithClockStopped({ client: reader, hash: INBOX });
  await rowAddresses({ count: ONE, label: "Earlier" });
  pressed("j");
  const open = await inConversation().findByRole("link", { name: "Open thread" });
  pressed("o");
  await inThread().findByText("Reply 0");

  expect([open.getAttribute("aria-keyshortcuts"), [globalThis.location.hash]]).toStrictEqual([
    "o",
    parents.map((parent) => `#/channels/${channel}/threads/${String(parent.id)}`),
  ]);

  unmount();
});

it("keys held with Ctrl or Meta do nothing", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { reader } = await threadsWithReplies({ channel: "web-inbox-keys-held", read: ONE, unread: NONE });
  const unmount = openWithClockStopped({ client: reader, hash: INBOX });
  await rowAddresses({ count: ONE, label: "Earlier" });

  expect([pressed({ ctrlKey: true, key: "j" }), pressed({ key: "ArrowDown", metaKey: true })]).toStrictEqual([
    INBOX,
    INBOX,
  ]);

  unmount();
});

it("keys outside the map, and j with no rows, do nothing", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { client } = await newIdentity({ kind: "agent", name: "web-inbox-keys-empty-reader" });
  const unmount = openWithClockStopped({ client, hash: INBOX });
  await screen.findByText("Nothing read yet.");

  expect([pressed("x"), pressed("j")]).toStrictEqual([INBOX, INBOX]);

  unmount();
});

it("esc goes back to the list from a conversation on a narrow window, and does nothing on a wide one", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { reader } = await threadsWithReplies({ channel: "web-inbox-keys-escape", read: ONE, unread: NONE });
  const unmount = openWithClockStopped({ client: reader, hash: INBOX });
  const [address = ""] = await rowAddresses({ count: ONE, label: "Earlier" });
  pressed("j");
  await inConversation().findByText("Thread 0");
  const wide = pressed("Escape");
  narrowWindow();

  expect([wide, pressed("Escape")]).toStrictEqual([address, INBOX]);

  unmount();
});
