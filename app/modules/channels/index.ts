/**
 * Channels on the wire, shared by the server, the SDK and the web: the
 * `ChannelName` brand and its check, the channel as the server shows it, the
 * request and answers of the channel routes, their paths, and the error codes
 * they refuse with.
 */
import type { IsoTime } from "../time/index.ts";

declare const brand: unique symbol;

/** A channel's name: 1–80 lowercase letters, digits or `-`. Unique on a server. */
export type ChannelName = string & { readonly [brand]: "ChannelName" };

/** The rule every channel name follows, for the backend's Schemas. */
export const channelNamePattern = /^[a-z0-9-]{1,80}$/u;

/**
 * Whether `value` follows the channel-name rule; if so, it is a `ChannelName`.
 * @param value The name to check.
 * @returns Whether `value` is a `ChannelName`.
 */
export function isChannelName(value: string): value is ChannelName {
  return channelNamePattern.test(value);
}

/** The description rule, in UTF-16 code units as `String.length` counts them. */
export const descriptionLength = { maximum: 500, minimum: 1 } as const;

/** A channel as the server shows it. */
export interface Channel {
  readonly name: ChannelName;
  /** 1–500 characters. */
  readonly description?: string;
  readonly createdAt: IsoTime;
}

/** The body of `POST /v1/channels`. The server checks the name and description. */
export interface CreateChannelRequest {
  readonly name: string;
  readonly description?: string;
}

/**
 * The body of `PATCH /v1/channels/:name`: a description sets it, checked by the same rule as create, and `null`
 * clears it.
 */
export interface UpdateChannelRequest {
  readonly description: string | null;
}

/** The answer to creating, getting or changing a channel. */
export interface ChannelResponse {
  readonly channel: Channel;
}

/** A channel in a list, with whether the caller subscribes to it; an agent never does. */
export interface ListedChannel extends Channel {
  readonly subscribed: boolean;
}

/** The answer to `GET /v1/channels`: every channel, or with `?subscribed=true` only the caller's, sorted by name. */
export interface ListChannelsResponse {
  readonly channels: readonly ListedChannel[];
}

/** `GET /v1/channels` lists channels; `POST /v1/channels` creates one, for any identity. */
export const channelsPath = "/v1/channels";

/**
 * `GET /v1/channels/:name`: one channel. `PATCH` changes its description, for an admin or its creator. `DELETE`
 * deletes it, softly, for an admin.
 */
export const channelPath = "/v1/channels/:name";

/** `POST /v1/channels/:name/restore`: brings a deleted channel back, for an admin. */
export const channelRestorePath = "/v1/channels/:name/restore";

/**
 * The codes the channel routes refuse with: a name in use (409), a missing channel (404), and a change by someone
 * who is neither an admin nor the channel's creator (403).
 */
export const channelErrorCodes = ["channel_exists", "channel_not_found", "channel_creator_only"] as const;
