import type { UnreadCounts } from "../../unread/index.ts";

const NONE = 0;

function hasUnread(counts: UnreadCounts): boolean {
  return counts.forYou + counts.activity > NONE;
}

function totalCounts(all: readonly UnreadCounts[]): UnreadCounts {
  let [activity, forYou] = [NONE, NONE];
  for (const counts of all) {
    activity += counts.activity;
    forYou += counts.forYou;
  }
  return { activity, forYou };
}

export { NONE, hasUnread, totalCounts };
