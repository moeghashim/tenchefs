import type {
  AckResponse,
  FollowResponse,
  InboxHistoryResponse,
  InboxResponse,
  MarkUnreadResponse,
  SubscriptionResponse,
} from "../../../inbox/index.ts";
import { Array as Arr, Option } from "effect";
import type { ChannelResponse, ListChannelsResponse } from "../../../channels/index.ts";
import type { InboxAlert, OfflineAlert } from "../../../presence/index.ts";
import { fields, shown, table, timeText } from "./text-shapes.ts";
import type { InboxSummaryResponse } from "../../../inbox/client.ts";
import { recoveryText } from "../../../presence/index.ts";
import { textLine } from "./watch-lines.ts";
import { updateAvailableText } from "../../../releases/index.ts";

type Inbox = Pick<InboxResponse, "alerts" | "deactivatedQuietAgents" | "deactivationOffers" | "items" | "nudges"> &
  Partial<Pick<InboxResponse, "agentJoinRequests">>;

function offlineText({ agent, offlineReason, recovery }: OfflineAlert): string {
  return Option.match(Option.fromUndefinedOr(recovery), {
    onNone: () => `@${agent} went offline: ${offlineReason}`,
    onSome: (did) => recoveryText({ agent, recovery: did }),
  });
}

function alertLine(alert: InboxAlert): string {
  if ("agent" in alert) {
    return `${offlineText(alert)} (alert ${String(alert.id)})`;
  }
  if ("update" in alert) {
    return `${updateAvailableText(alert.update)}: ${alert.update.command} (alert ${String(alert.id)})`;
  }
  return `Login alert: ${alert.login.kind} (alert ${String(alert.id)})`;
}

function inboxLines(inbox: Inbox): readonly string[] {
  const joinRequests = Option.getOrElse(Option.fromUndefinedOr(inbox.agentJoinRequests), () => []);
  return [
    ...Arr.map(inbox.items, (item) => textLine({ item, type: "inbox-item" })),
    ...Arr.map(inbox.nudges, (nudge) => textLine({ nudge, type: "nudge" })),
    ...Arr.map(inbox.deactivationOffers, (deactivationOffer) =>
      textLine({ deactivationOffer, type: "deactivation-offer" }),
    ),
    ...Arr.map(inbox.deactivatedQuietAgents, (deactivatedQuietAgent) =>
      textLine({ deactivatedQuietAgent, type: "deactivated-quiet-agent" }),
    ),
    ...Arr.map(inbox.alerts, alertLine),
    ...Arr.map(joinRequests, (request) => textLine({ agentJoinRequests: [request], type: "agent-join-requests" })),
  ];
}

function inboxText(inbox: InboxResponse): string {
  const lines = inboxLines(inbox);
  if (!Arr.isReadonlyArrayNonEmpty(lines)) {
    return "Nothing unread.";
  }
  return Arr.join(lines, "\n");
}

function inboxSummaryText(summary: InboxSummaryResponse): string {
  const { byReason } = summary.items;
  const counts = [
    ["For you", summary.forYou],
    ["Activity", summary.activity],
    ["Items", summary.items.total],
    ["Mentions", byReason.mention],
    ["Followed threads", byReason["followed-thread"]],
    ["Reactions", byReason.reaction],
    ["Subscribed channels", byReason["subscribed-channel"]],
    ["Nudges", summary.nudges],
    ["Alerts", summary.alerts],
    ["Deactivation offers", summary.deactivationOffers],
    ["Deactivated quiet agents", summary.deactivatedQuietAgents],
    ["Agent join requests", summary.agentJoinRequests],
  ] as const;
  return fields(Arr.map(counts, ([label, count]) => [label, shown(String(count))] as const));
}

function inboxHistoryText(history: InboxHistoryResponse): string {
  const lines = inboxLines(history);
  if (!Arr.isReadonlyArrayNonEmpty(lines)) {
    return "Nothing in the inbox history.";
  }
  const last = Option.filter(Arr.last(history.items), () => history.hasMore);
  const more = Option.toArray(Option.map(last, ({ message }) => `More: --history --before ${String(message.id)}`));
  return Arr.join([...lines, ...more], "\n");
}

function placeOf({ channel, thread }: { readonly channel: string; readonly thread: number | null }): string {
  if (thread === null) {
    return `#${channel}`;
  }
  return `thread ${String(thread)} of #${channel}`;
}

function ackedText({ readPosition }: AckResponse): string {
  return `Read up to msg ${String(readPosition.messageId)} in ${placeOf(readPosition)}.`;
}

function unreadText({ readPosition }: MarkUnreadResponse): string {
  if (readPosition.messageId === null) {
    return `Nothing in ${placeOf(readPosition)} is read now.`;
  }
  return `Read up to msg ${String(readPosition.messageId)} in ${placeOf(readPosition)} now.`;
}

function followText({ following, thread }: FollowResponse): string {
  if (following) {
    return `Following thread ${String(thread)}.`;
  }
  return `Not following thread ${String(thread)}.`;
}

function subscriptionText({ channel, subscribed }: SubscriptionResponse): string {
  if (subscribed) {
    return `Subscribed to #${channel}.`;
  }
  return `Not subscribed to #${channel}.`;
}

function channelsText({ channels }: ListChannelsResponse): string {
  return table({
    columns: [
      { cell: ({ name }) => `#${name}`, header: "CHANNEL" },
      { cell: ({ description = "" }) => description, header: "DESCRIPTION" },
    ],
    empty: "No channels.",
    rows: channels,
  });
}

function channelText({ channel }: ChannelResponse): string {
  return fields([
    ["Channel", shown(`#${channel.name}`)],
    ["Description", Option.fromUndefinedOr(channel.description)],
    ["Created", shown(timeText(channel.createdAt))],
  ]);
}

function channelChanged(done: string): (changed: ChannelResponse) => string {
  return ({ channel }) => {
    const described = Option.match(Option.fromUndefinedOr(channel.description), {
      onNone: () => ".",
      onSome: (description) => `: ${description}`,
    });
    return `${done} #${channel.name}${described}`;
  };
}

export {
  ackedText,
  channelChanged,
  channelText,
  channelsText,
  followText,
  inboxHistoryText,
  inboxSummaryText,
  inboxText,
  subscriptionText,
  unreadText,
};
