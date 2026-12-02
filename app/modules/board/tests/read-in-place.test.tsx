import type { InboxRow, Unread } from "../../unread/index.ts";
import { adminClient, humanIn, opened } from "./held-store.ts";
import { createUnread, rowsOf } from "../../unread/index.ts";
import { expect, it, onTestFinished, vi } from "vitest";
import { waitFor } from "@testing-library/react";

const NAME = "web-read-in-place";
const NONE = 0;
const ONE = 1;
const TWO = 2;
const THREE = 3;

interface Reading {
  readonly unread: Unread;
  readonly rows: readonly InboxRow[];
}

function rowsIn(unread: Unread, me: string): readonly InboxRow[] {
  const state = unread.snapshot();
  if (state.status !== "loaded") {
    return [];
  }
  return rowsOf({ items: state.items, me });
}

async function postedIn(channel: string, reader: Awaited<ReturnType<typeof humanIn>>): Promise<void> {
  await adminClient().createChannel({ name: channel });
  await reader.client.subscribe(channel);
  await adminClient().createMessage({ channel, text: "Ship it?" });
}

async function readingTwoChannels(name: string): Promise<Reading> {
  const channel = `${NAME}-${name}`;
  const reader = await humanIn(channel);
  await postedIn(channel, reader);
  await postedIn(`${channel}-other`, reader);
  const unread = createUnread({ boardStore: opened({ client: reader.client }).store });
  onTestFinished(unread.subscribe(vi.fn<() => void>()));
  await waitFor(() => {
    expect(rowsIn(unread, reader.name)).toHaveLength(TWO);
  });
  return { rows: rowsIn(unread, reader.name), unread };
}

function keptWithRepeats(readInPlace: Unread["readInPlace"], rows: readonly InboxRow[]): void {
  for (const row of [...rows, ...rows.slice(ONE)]) {
    readInPlace.keep(row);
  }
  for (const row of rows.slice(NONE, ONE)) {
    readInPlace.keep({ ...row });
  }
}

it("keeps each row marked read in place, one per row, while the Inbox reads them, and forgets them after", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const { rows, unread } = await readingTwoChannels("kept");
  const { readInPlace } = unread;
  const listener = vi.fn<() => void>();
  const leave = readInPlace.subscribe(listener);
  keptWithRepeats(readInPlace, rows);

  expect(readInPlace.snapshot().map((row) => row.key)).toStrictEqual(rows.toReversed().map((row) => row.key));
  expect(listener).toHaveBeenCalledTimes(THREE);

  leave();

  expect(readInPlace.snapshot()).toStrictEqual([]);
});
