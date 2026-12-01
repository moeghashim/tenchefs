import type { TopLevelMessage } from "../../sdk/index.ts";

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

export { activityOf, inActivityOrder };
