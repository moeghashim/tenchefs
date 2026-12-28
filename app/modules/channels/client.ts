/**
 * The calls a client makes on channels: create, list, get, update, delete and restore; and on the caller's Sections. The SDK's `CookoutClient` has
 * them.
 */
import type {
  ChangeSectionRequest,
  ChannelResponse,
  CreateChannelRequest,
  CreateSectionRequest,
  ListChannelsResponse,
  SectionId,
  SectionsResponse,
  UpdateChannelRequest,
} from "./index.ts";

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
/** Reading and changing the caller's own Sections, for a human: an agent is 403 `human_only` on each. */
export interface SectionCalls {
  /** `GET /v1/sections`: the caller's Sections, in their order. */
  readonly listSections: () => Promise<SectionsResponse>;
  /** `POST /v1/sections`: makes an expanded Section with no channels, last. */
  readonly createSection: (request: CreateSectionRequest) => Promise<SectionsResponse>;
  /** `PATCH /v1/sections/:id`: renames, collapses, expands or moves it. One the caller doesn't have is 404 `section_not_found`. */
  readonly changeSection: (id: SectionId, change: ChangeSectionRequest) => Promise<SectionsResponse>;
  /** `DELETE /v1/sections/:id`: deletes it, leaving its channels in no Section. Else 404 `section_not_found`. */
  readonly deleteSection: (id: SectionId) => Promise<SectionsResponse>;
  /**
   * `PUT /v1/channels/:name/section`: puts the channel in that Section, out of any other, or in none for `null`. 404
   * `channel_not_found`, or 404 `section_not_found`.
   */
  readonly placeChannel: (channel: string, section: SectionId | null) => Promise<SectionsResponse>;
}

export type { AssetStoreCalls } from "../asset-store/index.ts";
