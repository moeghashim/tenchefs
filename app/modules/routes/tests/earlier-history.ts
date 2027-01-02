import type { CookoutClient, MessageId } from "../../sdk/index.ts";
import { agentShown, anonymousClient } from "./identities.ts";
import { endInView } from "./end-in-view.ts";
import { holdsCallsOpen } from "../../testing/web.ts";
import { openWithClockStopped } from "./clock.ts";
import { screen } from "@testing-library/react";
import { subscribedReader } from "./inbox-reader.ts";

const NONE = 0;
const ONE = 1;

interface Posting {
  readonly poster: CookoutClient;
  readonly channel: string;
  readonly texts: readonly string[];
}

async function postAll({ channel, poster, texts }: Posting): Promise<MessageId> {
  const [text, ...rest] = texts;
  const { message } = await poster.createMessage({ channel, text: String(text) });
  if (rest.length === NONE) {
    return message.id;
  }
  const last = await postAll({ channel, poster, texts: rest });
  return last;
}

async function readThenUnread(channel: string): Promise<CookoutClient> {
  const { poster, reader } = await subscribedReader(channel);
  await reader.ack(await postAll({ channel, poster, texts: ["One", "Two", "Three"] }));
  await postAll({ channel, poster, texts: ["Four", "Five", "Six"] });
  return reader;
}

interface Row {
  readonly channel: string;
  readonly text: string;
}

function postedRow({ channel, text }: Row): string {
  return `#/inbox/${channel} New in #${channel}${agentShown(`${channel}-poster`)}posted in #${channel}just now${text}`;
}

function newRow({ channel, text }: Row): string {
  return `#/inbox/${channel} New in #${channel}${agentShown(`${channel}-poster`)}posted in #${channel}3 newjust now${text}`;
}

function clientFor(refused: boolean, reader: CookoutClient): CookoutClient {
  if (refused) {
    return anonymousClient();
  }
  return reader;
}

function historyRefused(reader: CookoutClient, refused: (asked: number) => boolean): CookoutClient {
  let asked = NONE;
  return {
    ...reader,
    inboxHistory: async (query) => {
      asked += ONE;
      const page = await clientFor(refused(asked), reader).inboxHistory(query);
      return page;
    },
  };
}

interface Refusing {
  readonly reader: CookoutClient;
  readonly pages: number;
}

function historyRefusedAfter({ pages, reader }: Refusing): CookoutClient {
  return historyRefused(reader, (asked) => asked > pages);
}

function historyRefusedOnceAfter({ pages, reader }: Refusing): CookoutClient {
  return historyRefused(reader, (asked) => asked === pages + ONE);
}

interface InFlight {
  readonly client: CookoutClient;
  readonly hold: () => void;
  readonly most: () => number;
  readonly release: () => void;
}

function historyInFlight(reader: CookoutClient): InFlight {
  let now = NONE;
  let most = NONE;
  let held = Promise.withResolvers<boolean>();
  held.resolve(true);
  return {
    client: {
      ...reader,
      inboxHistory: async (query) => {
        now += ONE;
        most = Math.max(most, now);
        await held.promise;
        const page = await reader.inboxHistory(query);
        now -= ONE;
        return page;
      },
    },
    hold: () => {
      holdsCallsOpen("inboxHistory");
      held = Promise.withResolvers<boolean>();
    },
    most: () => most,
    release: () => {
      held.resolve(true);
    },
  };
}

interface Counted {
  readonly client: CookoutClient;
  readonly asked: () => number;
}

function historyCounted(reader: CookoutClient): Counted {
  let asked = NONE;
  return {
    asked: () => asked,
    client: {
      ...reader,
      inboxHistory: async (query) => {
        asked += ONE;
        const page = await reader.inboxHistory(query);
        return page;
      },
    },
  };
}

interface Opening {
  readonly client: CookoutClient;
  readonly pageSize: number;
}

interface EarlierOpened {
  readonly scrollToEnd: () => void;
  readonly close: () => void;
}

async function earlierOpened({ client, pageSize }: Opening): Promise<EarlierOpened> {
  const ends = endInView();
  const unmount = openWithClockStopped({ client, hash: "#/inbox", pageSize });
  await screen.findByRole("list", { name: "Earlier" });
  return {
    close: () => {
      unmount();
      ends.restore();
    },
    scrollToEnd: ends.scrollToEnd,
  };
}

export {
  earlierOpened,
  historyCounted,
  historyInFlight,
  historyRefusedAfter,
  historyRefusedOnceAfter,
  newRow,
  postAll,
  postedRow,
  readThenUnread,
};
