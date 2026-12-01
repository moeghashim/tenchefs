import { Array as Arr, Effect, Option, Predicate } from "effect";
import type { ChannelPageRequest, Storage, StorageUnavailable, StoredPage } from "../../../storage/server.ts";
import type { ListMessagesResponse, TopLevelMessage } from "../../index.ts";
import type { ChannelPageQuery } from "./channel-page-wire.ts";
import type { Refusal } from "./refusals.ts";
import { activityCursorText } from "./channel-page-wire.ts";
import { channelNotFound } from "../../../channels/server.ts";
import { isChannelName } from "../../../channels/index.ts";
import { pageSize } from "../../index.ts";
import { shownPage } from "./reactions.ts";

type ChannelPage = (
  channel: string,
  query: ChannelPageQuery,
) => Effect.Effect<ListMessagesResponse, Refusal | StorageUnavailable>;

function pageRequest({ before, cursor, limit = pageSize.default }: ChannelPageQuery): ChannelPageRequest {
  if (Predicate.isNotUndefined(before)) {
    return { before, limit };
  }
  if (Predicate.isNotUndefined(cursor)) {
    return { after: cursor, limit };
  }
  return { limit };
}

function cursorText({ createdAt, id, latestReplyAt }: TopLevelMessage): string {
  return activityCursorText({ activityAt: latestReplyAt ?? createdAt, id });
}

function cursorOf(page: ChannelPageRequest, { hasMore, messages }: StoredPage): string | null {
  const first = Arr.head(messages);
  if (!hasMore || Option.isNone(first) || "before" in page) {
    return null;
  }
  return cursorText(first.value);
}

function pageWith(storage: Storage["Service"]): ChannelPage {
  return (channel, query) =>
    Effect.gen(function* pageChannel() {
      if (!isChannelName(channel)) {
        return yield* Effect.fail(channelNotFound(channel));
      }
      const request = pageRequest(query);
      const page = yield* storage.listChannelMessages(channel, request);
      if (Predicate.isUndefined(page)) {
        return yield* Effect.fail(channelNotFound(channel));
      }
      const shown = yield* shownPage({ shown: page, storage });
      return { ...shown, cursor: cursorOf(request, page) };
    });
}

export type { ChannelPageQuery } from "./channel-page-wire.ts";
export { pageWith };
