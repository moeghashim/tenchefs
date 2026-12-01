import type { ActivityCursor, ChannelPageRequest, StoredPage } from "./messages.ts";
import { Array as Arr, Order, Predicate } from "effect";
import type { IsoTime } from "../../../time/index.ts";
import type { TopLevelMessage } from "../../../messages/index.ts";

type ActivityPageRequest = Exclude<ChannelPageRequest, { readonly before: unknown }>;

const AFTER = 1;

function activityOf(message: TopLevelMessage): IsoTime {
  return message.latestReplyAt ?? message.createdAt;
}

function keyOf(message: TopLevelMessage): ActivityCursor {
  return { activityAt: activityOf(message), id: message.id };
}

const newestActivityFirst: Order.Order<ActivityCursor> = Order.flip(
  Order.combine(
    Order.mapInput(Order.String, (key: ActivityCursor) => key.activityAt),
    Order.mapInput(Order.Number, (key: ActivityCursor) => key.id),
  ),
);

function isPast({ after }: ActivityPageRequest): (message: TopLevelMessage) => boolean {
  return (message) => Predicate.isUndefined(after) || newestActivityFirst(keyOf(message), after) === AFTER;
}

interface ActivityPaging {
  readonly threads: readonly TopLevelMessage[];
  readonly page: ActivityPageRequest;
}

function activityPage({ page, threads }: ActivityPaging): StoredPage {
  const past = Arr.filter(Arr.sort(threads, Order.mapInput(newestActivityFirst, keyOf)), isPast(page));
  return { hasMore: past.length > page.limit, messages: Arr.reverse(Arr.take(past, page.limit)) };
}

export { type ActivityPageRequest, activityPage };
