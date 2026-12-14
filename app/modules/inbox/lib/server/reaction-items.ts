import { Array as Arr, Effect, Option, Order, String as Str, pipe } from "effect";
import type { Message, MessageId, Reaction } from "../../../messages/index.ts";
import type { Storage, StorageUnavailable } from "../../../storage/server.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { InboxItem } from "../../index.ts";
import { mentionPattern } from "../../../messages/index.ts";
import { reactionCounter } from "../../../messages/server.ts";

type Fails<Value> = Effect.Effect<Value, StorageUnavailable>;

type Store = Storage["Service"];

type StoredItem = Omit<InboxItem, "channel">;

const ONE_AT_A_TIME = { concurrency: 1 } as const;

const byMessageId: Order.Order<StoredItem> = Order.mapInput(Order.Number, (item: StoredItem) => item.message.id);

interface Reacted {
  readonly id: MessageId;
  readonly reactions: readonly Reaction[];
}

interface ForAuthor {
  readonly storage: Store;
  readonly author: IdentityName;
}

interface Counting<Item> {
  readonly storage: Store;
  readonly items: readonly Item[];
}

function reactedMessages(reactions: readonly Reaction[]): readonly Reacted[] {
  const ids = Arr.dedupe(Arr.map(reactions, (reaction) => reaction.messageId));
  return Arr.map(ids, (id) => ({ id, reactions: Arr.filter(reactions, (reaction) => reaction.messageId === id) }));
}

function itemOf(storage: Store, { id, reactions }: Reacted): Fails<readonly StoredItem[]> {
  return Effect.map(storage.getThread(id), (thread) =>
    Arr.flatMap(Arr.fromNullishOr(thread), ({ parent, replies }) =>
      Arr.map(
        Arr.filter([parent, ...replies], (message: Message) => message.id === id),
        (message): StoredItem => ({ message, newReactions: reactions, parent, reasons: ["reaction"] }),
      ),
    ),
  );
}

function reactionItems({ author, storage }: ForAuthor): Fails<readonly StoredItem[]> {
  return Effect.flatMap(storage.listUnseenReactions(author), (reactions) =>
    Effect.map(
      Effect.forEach(reactedMessages(reactions), (reacted) => itemOf(storage, reacted), ONE_AT_A_TIME),
      Arr.flatten,
    ),
  );
}

function reactionItemFor(asking: ForAuthor & { readonly id: MessageId }): Fails<readonly StoredItem[]> {
  return Effect.map(reactionItems(asking), (items) => Arr.filter(items, (item) => item.message.id === asking.id));
}

function withReactionItems({ items, ...asking }: ForAuthor & Counting<StoredItem>): Fails<readonly StoredItem[]> {
  return Effect.map(reactionItems(asking), (reacted) => Arr.sort([...items, ...reacted], byMessageId));
}

function itemsWithReactions<Item extends StoredItem>({ items, storage }: Counting<Item>): Fails<readonly Item[]> {
  const ids = Arr.flatMap(items, (item) => [item.message.id, item.parent.id]);
  return Effect.map(reactionCounter({ shown: ids, storage }), (counted) =>
    Arr.map(items, (item) => ({ ...item, message: counted(item.message), parent: counted(item.parent) })),
  );
}

function othersOn(
  reactions: readonly Reaction[],
  { author, id }: { readonly author: IdentityName; readonly id: MessageId },
): readonly Reaction[] {
  return Arr.filter(reactions, (reaction) => reaction.messageId === id && reaction.identity !== author);
}

function withHistoryReactions<Item extends StoredItem>({
  author,
  items,
  storage,
}: ForAuthor & Counting<Item>): Fails<readonly Item[]> {
  const reacted = Arr.filter(items, (item) => item.reasons.includes("reaction"));
  if (!Arr.isReadonlyArrayNonEmpty(reacted)) {
    return Effect.succeed(items);
  }
  return Effect.map(storage.listReactions(Arr.map(reacted, (item) => item.message.id)), (reactions) =>
    Arr.map(items, (item) => {
      if (!item.reasons.includes("reaction")) {
        return item;
      }
      return { ...item, newReactions: othersOn(reactions, { author, id: item.message.id }) };
    }),
  );
}

function seenUpTo({ author, storage, upTo }: ForAuthor & { readonly upTo: MessageId }): Fails<void> {
  return Effect.flatMap(storage.listUnseenReactions(author), (reactions) => {
    const ids = Arr.map(reactions, (reaction) => reaction.messageId);
    return storage.markReactionsSeen(
      author,
      Arr.filter(ids, (id) => id <= upTo),
    );
  });
}

function reachedVia(message: Message, identity: IdentityName): Option.Option<string> {
  if (
    Option.exists(pipe(message.text, Str.match(mentionPattern)), (named: readonly string[]) => named.includes(identity))
  ) {
    return Option.none();
  }
  return Option.map(
    Arr.findFirst(message.roleMentions ?? [], ({ reached }) => reached.includes(identity)),
    ({ role }) => role,
  );
}

interface Viewing<Item> {
  readonly identity: IdentityName;
  readonly item: Item;
}

function withVia<Item extends Pick<InboxItem, "message" | "reasons" | "via">>({ identity, item }: Viewing<Item>): Item {
  if (!item.reasons.includes("mention")) {
    return item;
  }
  return Option.match(reachedVia(item.message, identity), {
    onNone: () => item,
    onSome: (via) => ({ ...item, via }),
  });
}

export {
  itemsWithReactions,
  reactionItemFor,
  reactionItems,
  seenUpTo,
  withHistoryReactions,
  withReactionItems,
  withVia,
};
