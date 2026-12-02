import type { ChannelName, InboxItem, MessageId } from "../../sdk/index.ts";
import type { InboxRow, Unread, UnreadState } from "../../unread/index.ts";
import { inboxRows, rowKey, rowsOf, threadOf } from "../../board/index.ts";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { BoardState } from "../../board/index.ts";
import type { InboxSelection } from "../../paths/index.ts";
import { isThreadDeleted } from "./thread-deleted.ts";
import { useBoardInbox } from "./use-board-inbox.ts";

interface InboxRows {
  readonly rows: readonly InboxRow[];
  readonly held: readonly InboxRow[];
}

interface RowsOf {
  readonly unread: Unread;
  readonly state: UnreadState;
  readonly me: string;
  readonly selected: InboxSelection | null;
}

interface Choice {
  readonly row: InboxRow;
  readonly selected: InboxSelection | null;
}

function isSelected({ row, selected }: Choice): boolean {
  return selected !== null && row.key === rowKey(selected) && row.latest.channel.name === selected.channel;
}

interface Holding {
  readonly gone: string;
  readonly rows: readonly InboxRow[];
  readonly kept: readonly InboxItem[];
  readonly readHere: readonly InboxRow[];
  readonly me: string;
  readonly selected: InboxSelection | null;
}

interface Place {
  readonly channel: ChannelName;
  readonly thread: MessageId | null;
}

function placesOf(readHere: readonly InboxRow[], selected: InboxSelection | null): readonly Place[] {
  const places: Place[] = readHere.map((row) => ({ channel: row.latest.channel.name, thread: row.thread }));
  if (selected !== null) {
    places.push({ channel: selected.channel, thread: selected.thread });
  }
  return places;
}

function goneOf(state: BoardState, places: readonly Place[]): string {
  const gone: string[] = [];
  for (const { channel, thread } of places) {
    if (thread !== null && isThreadDeleted(threadOf({ channel, id: thread })(state))) {
      gone.push(String(thread));
    }
  }
  return gone.toSorted().join(" ");
}

function isGone(row: InboxRow, gone: string): boolean {
  return row.thread !== null && gone.split(" ").includes(String(row.thread));
}

function heldOf({ gone, kept, me, readHere, rows, selected }: Holding): readonly InboxRow[] {
  const shown = new Set(rows.map((row) => row.key));
  const here = readHere.filter((row) => !shown.has(row.key));
  const chosen = rowsOf({ items: kept, me }).find((row) => isSelected({ row, selected })) ?? null;
  const held = [...here];
  if (chosen !== null && !shown.has(chosen.key) && !here.some((row) => row.key === chosen.key)) {
    held.push(chosen);
  }
  return held.filter((row) => !isGone(row, gone));
}

function shownWith(rows: readonly InboxRow[], held: readonly InboxRow[]): InboxRows {
  return {
    held,
    rows: [...rows, ...held].toSorted((first, second) => second.latest.message.id - first.latest.message.id),
  };
}

function useInboxRows({ me, selected, unread }: RowsOf): InboxRows {
  const selection = unread.selection(selected);
  const { readInPlace } = unread;
  const { items: kept } = useSyncExternalStore(selection.subscribe, selection.snapshot);
  const readHere = useSyncExternalStore(readInPlace.subscribe, readInPlace.snapshot);
  const rows = useBoardInbox((state) => inboxRows({ me, state }));
  const gone = useBoardInbox((state) => goneOf(state, placesOf(readHere, selected)));
  const shown = useMemo(
    () => shownWith(rows, heldOf({ gone, kept, me, readHere, rows, selected })),
    [gone, kept, me, readHere, rows, selected],
  );
  const chosen = shown.rows.find((row) => isSelected({ row, selected })) ?? null;
  useEffect(() => {
    if (chosen !== null) {
      readInPlace.keep(chosen);
    }
  }, [chosen, readInPlace]);
  return shown;
}

function heldKeys(rows: InboxRows): readonly string[] {
  return rows.held.map((row) => row.key);
}

export { type InboxRows, heldKeys, isSelected, useInboxRows };
