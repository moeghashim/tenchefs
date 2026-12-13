/**
 * How the Inbox is counted, by the web's badges and the server's summary alike, so the two can't disagree (#1222,
 * Matt, board msg 13647, 2026-12-13). Each unread item is for you (a mention, a reaction on your message, a reply in a
 * thread you started) or activity (`whyOf`, `isForYou`), counted overall (`countsOf`), by channel
 * (`countsByChannel`) and by thread (`newsByThread`); `threadsWithNews` lists a channel's threads with news for you.
 * `inboxSummaryOf` counts a whole inbox, notices too, into the `InboxSummaryResponse` of `GET /v1/inbox/summary`.
 */
import type { InboxItem, InboxReason, InboxResponse } from "../inbox/index.ts";
import type { InboxSummaryResponse } from "../inbox/client.ts";
import { countsOf } from "./lib/levels.ts";

interface SummaryReading {
  readonly inbox: InboxResponse;
  readonly me: string;
}

function withReason(items: readonly InboxItem[], reason: InboxReason): number {
  return items.filter((item) => item.reasons.includes(reason)).length;
}

function byReasonOf(items: readonly InboxItem[]): Readonly<Record<InboxReason, number>> {
  return {
    "followed-thread": withReason(items, "followed-thread"),
    mention: withReason(items, "mention"),
    reaction: withReason(items, "reaction"),
    "subscribed-channel": withReason(items, "subscribed-channel"),
  };
}

function noticesOf(inbox: InboxResponse): number {
  return (
    inbox.alerts.length +
    inbox.nudges.length +
    inbox.deactivationOffers.length +
    inbox.deactivatedQuietAgents.length +
    inbox.agentJoinRequests.length
  );
}

/**
 * Counts an inbox as the web's Inbox badge does.
 * @param reading The inbox, and the name of whoever it belongs to.
 * @param reading.inbox The inbox, as `GET /v1/inbox` answers it.
 * @param reading.me The name of whoever the inbox belongs to.
 * @returns The inbox's counts.
 */
export function inboxSummaryOf({ inbox, me }: SummaryReading): InboxSummaryResponse {
  const counts = countsOf({ items: inbox.items, me });
  return {
    activity: counts.activity,
    agentJoinRequests: inbox.agentJoinRequests.length,
    alerts: inbox.alerts.length,
    deactivatedQuietAgents: inbox.deactivatedQuietAgents.length,
    deactivationOffers: inbox.deactivationOffers.length,
    forYou: counts.forYou + noticesOf(inbox),
    items: { byReason: byReasonOf(inbox.items), total: inbox.items.length },
    nudges: inbox.nudges.length,
  };
}

export {
  NO_COUNTS,
  type ThreadNews,
  type UnreadCounts,
  type UnreadWhy,
  countsByChannel,
  countsOf,
  isForYou,
  newsByThread,
  threadsWithNews,
  whyOf,
} from "./lib/levels.ts";
