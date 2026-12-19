import type { Message, MessageId, TopLevelMessage } from "../../sdk/index.ts";

function activityOf(message: TopLevelMessage): string {
  return message.latestReplyAt ?? message.createdAt;
}

function leastActiveFirst(one: TopLevelMessage, other: TopLevelMessage): number {
  const [oneAt, otherAt] = [activityOf(one), activityOf(other)];
  return Number(oneAt > otherAt) - Number(oneAt < otherAt);
}

function inActivityOrder(messages: readonly TopLevelMessage[]): readonly TopLevelMessage[] {
  return messages.toSorted(leastActiveFirst);
}

interface Ordering {
  readonly table: ReadonlyMap<MessageId, Message>;
  readonly ids: readonly MessageId[];
}

function idsInActivityOrder({ ids, table }: Ordering): readonly MessageId[] {
  const held = ids
    .map((id) => table.get(id))
    .filter((message): message is TopLevelMessage => typeof message === "object" && message.kind === "top-level");
  const sorted = inActivityOrder(held).map(({ id }) => id);
  return [...sorted, ...ids.filter((id) => !sorted.includes(id))];
}

interface Placing {
  readonly before: readonly MessageId[];
  readonly read: readonly MessageId[];
}

function inKeptPlaces({ before, read }: Placing): readonly MessageId[] {
  const kept = before.filter((id) => read.includes(id));
  return [...kept, ...read.filter((id) => !before.includes(id))];
}

function withOlder({ before, read }: Placing): readonly MessageId[] {
  return [...read.filter((id) => !before.includes(id)), ...before];
}

export { activityOf, idsInActivityOrder, inKeptPlaces, withOlder };
