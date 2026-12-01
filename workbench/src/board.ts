import { Array as Arr, Effect, Layer, ManagedRuntime, pipe } from "effect";
import type { BoardView, ReadFailed, Reading } from "./board-reads.ts";
import type { CookoutClient, CookoutEvent } from "../../app/modules/sdk/index.ts";
import { called, emptyView, readChannel, readInbox, readMe, readPeople, together } from "./board-reads.ts";
import { createLive, eventSourceAdapter } from "../../app/modules/live/index.ts";
import type { ViewStore } from "./view-store.ts";
import { createCookoutClient } from "../../app/modules/sdk/index.ts";
import { createViewStore } from "./view-store.ts";

interface Board {
  readonly subscribe: (listener: () => void) => () => void;
  readonly view: () => BoardView;
  readonly open: (channel: string) => void;
  readonly send: (channel: string, text: string) => void;
}

interface Readers {
  readonly client: CookoutClient;
  readonly opened: ReadonlySet<string>;
  readonly read: (reading: Effect.Effect<Partial<BoardView>, ReadFailed>) => void;
  readonly view: () => BoardView;
}

function readEverything({ client, opened, view }: Readers): Reading {
  const channels = pipe(
    [...opened],
    Arr.map((channel) => readChannel({ channel, client, shown: view() })),
  );
  return Effect.gen(function* readingEverything() {
    const parts = yield* Effect.all([readMe(client), readPeople(client), readInbox(client), ...channels], together);
    const whole: Partial<BoardView> = { state: "ready" };
    for (const part of parts) {
      Object.assign(whole, part);
    }
    return whole;
  });
}

function hearer(readers: Readers): (event: CookoutEvent) => void {
  const { client, opened, read } = readers;
  function readInboxNow(): void {
    read(readInbox(client));
  }
  function readPeopleNow(): void {
    read(readPeople(client));
  }
  const others: Partial<Record<CookoutEvent["type"], () => void>> = {
    "inbox-item": readInboxNow,
    presence: readPeopleNow,
    "read-position": readInboxNow,
  };
  return (event) => {
    if (event.type === "message") {
      readInboxNow();
      if (opened.has(event.message.channel)) {
        read(readChannel({ channel: event.message.channel, client, shown: readers.view() }));
      }
      return;
    }
    const other = others[event.type];
    if (typeof other === "function") {
      other();
    }
  };
}

function reader(store: ViewStore): (reading: Effect.Effect<Partial<BoardView>, ReadFailed>) => void {
  const runtime = ManagedRuntime.make(Layer.empty);
  return (reading) => {
    runtime.runFork(Effect.match(reading, { onFailure: store.fail, onSuccess: store.change }));
  };
}

function createBoard(url: string): Board {
  const client = createCookoutClient({ env: {}, url });
  const store = createViewStore(emptyView);
  const opened = new Set<string>();
  const read = reader(store);
  const readers: Readers = { client, opened, read, view: store.view };
  const heard = hearer(readers);
  function back(): void {
    read(readEverything(readers));
  }
  function follow(): void {
    createLive(eventSourceAdapter(url)).follow({ back, heard });
  }
  read(Effect.tap(readEverything(readers), Effect.sync(follow)));
  return {
    open: (channel) => {
      if (!opened.has(channel)) {
        opened.add(channel);
        read(readChannel({ channel, client, shown: store.view() }));
      }
    },
    send: (channel, text) => {
      const sending = called(client.createMessage.bind(client, { channel, text }));
      read(Effect.as(sending, {}));
    },
    subscribe: store.subscribe,
    view: store.view,
  };
}

export type { Board };
export { createBoard };
