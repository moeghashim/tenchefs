/**
 * The calls a client makes on channels: create, list, get, update, delete and restore. The SDK's `CookoutClient` has
 * them.
 */
import type { ChannelResponse, CreateChannelRequest, ListChannelsResponse, UpdateChannelRequest } from "./index.ts";

/** Creating, reading and changing channels. */
export interface ChannelCalls {
  /** `POST /v1/channels`: any identity can create a channel, which subscribes it. A name in use is 409 `channel_exists`. */
  readonly createChannel: (request: CreateChannelRequest) => Promise<ChannelResponse>;
  /** `GET /v1/channels`: every channel, sorted by name. */
  readonly listChannels: () => Promise<ListChannelsResponse>;
  /** `GET /v1/channels?subscribed=true`: the channels the caller subscribes to, sorted by name. */
  readonly listSubscribedChannels: () => Promise<ListChannelsResponse>;
  /** `GET /v1/channels/:name`. A missing channel is 404 `channel_not_found`. */
  readonly getChannel: (name: string) => Promise<ChannelResponse>;
  /** `DELETE /v1/channels/:name`, admin only: hides it and all in it, keeping its name taken. Else 404. */
  readonly deleteChannel: (name: string) => Promise<ChannelResponse>;
  /** `POST /v1/channels/:name/restore`, admin only: brings a deleted channel back as it was. Else 404. */
  readonly restoreChannel: (name: string) => Promise<ChannelResponse>;
  /** `PATCH /v1/channels/:name`, admin or creator: sets the description, `null` clears it. Else 403 or 404. */
  readonly updateChannel: (name: string, change: UpdateChannelRequest) => Promise<ChannelResponse>;
}
export type { AssetStoreCalls } from "../asset-store/index.ts";
