import { Array as Arr, Effect, Record as Rec, pipe } from "effect";
import type { CookoutClient, Identity, Reply, ThreadResponse, TopLevelMessage } from "../../app/modules/sdk/index.ts";

type BoardState = "failed" | "loading" | "ready" | "signed-out";

interface Person {
  readonly name: string;
  readonly label: string;
  readonly kind: Identity["kind"];
  readonly online: boolean;
}

interface BoardView {
  readonly state: BoardState;
  readonly me: string;
  readonly channels: readonly string[];
  readonly people: readonly Person[];
  readonly inboxCount: number;
  readonly messages: Readonly<Record<string, readonly TopLevelMessage[]>>;
  readonly replies: Readonly<Record<string, readonly Reply[]>>;
}

type ReadFailed = "read-failed";

type Reading = Effect.Effect<Partial<BoardView>, ReadFailed>;

interface ChannelRead {
  readonly client: CookoutClient;
  readonly channel: string;
  readonly shown: BoardView;
}

type Presence = Awaited<ReturnType<CookoutClient["presence"]>>["presence"][number];

const emptyView: BoardView = {
  channels: [],
  inboxCount: 0,
  me: "",
  messages: {},
  people: [],
  replies: {},
  state: "loading",
};

const PAGE_SIZE = 50;

const NO_REPLIES = 0;

const together = { concurrency: "unbounded" } as const;

function called<Value>(run: () => Promise<Value>): Effect.Effect<Value, ReadFailed> {
  return Effect.tryPromise({ catch: (): ReadFailed => "read-failed", try: run });
}

function personOf(identity: Identity, presence: readonly Presence[]): Person {
  const online = pipe(
    presence,
    Arr.some((entry) => entry.identity === identity.name && entry.online),
  );
  return { kind: identity.kind, label: identity.displayName ?? identity.name, name: identity.name, online };
}

function readPeople(client: CookoutClient): Reading {
  return Effect.gen(function* readingPeople() {
    const [listed, present] = yield* Effect.all([called(client.listIdentities), called(client.presence)], together);
    return {
      people: pipe(
        listed.identities,
        Arr.map((identity) => personOf(identity, present.presence)),
      ),
    };
  });
}

function readInbox(client: CookoutClient): Reading {
  return Effect.map(called(client.inbox), ({ items }) => ({ inboxCount: items.length }));
}

function repliesById(read: readonly ThreadResponse[]): Record<string, readonly Reply[]> {
  return Rec.fromEntries(
    pipe(
      read,
      Arr.map((thread) => [String(thread.parent.id), thread.replies] as const),
    ),
  );
}

interface RepliesRead {
  readonly client: CookoutClient;
  readonly parents: readonly TopLevelMessage[];
}

function readReplies({ client, parents }: RepliesRead): Effect.Effect<Record<string, readonly Reply[]>, ReadFailed> {
  const threads = pipe(
    parents,
    Arr.filter((parent) => parent.replyCount > NO_REPLIES),
    Arr.map((parent) => called(client.getThread.bind(client, parent.id))),
  );
  return Effect.map(Effect.all(threads, together), repliesById);
}

function readChannel({ client, channel, shown }: ChannelRead): Reading {
  return Effect.gen(function* readingChannel() {
    const page = yield* called(client.listMessages.bind(client, channel, { limit: PAGE_SIZE }));
    const replies = yield* readReplies({ client, parents: page.messages });
    return { messages: { ...shown.messages, [channel]: page.messages }, replies: { ...shown.replies, ...replies } };
  });
}

function readMe(client: CookoutClient): Reading {
  return Effect.gen(function* readingMe() {
    const [mine, listed] = yield* Effect.all([called(client.whoami), called(client.listChannels)], together);
    return {
      channels: pipe(
        listed.channels,
        Arr.map((channel) => channel.name),
      ),
      me: mine.identity.name,
    };
  });
}

export type { BoardState, BoardView, Person, ReadFailed, Reading };
export { called, emptyView, readChannel, readInbox, readMe, readPeople, together };
