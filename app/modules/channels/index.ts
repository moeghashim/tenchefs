/**
 * Channels on the wire, shared by the server, the SDK and the web: the
 * `ChannelName` brand and its check, the channel as the server shows it, the
 * request and answers of the channel routes, their paths, and the error codes
 * they refuse with. Sections are here too: a Section is a named, collapsible group of channels in one person's sidebar
 * (GLOSSARY.md), kept for that person alone, with its `SectionId`, its routes' requests, answer and paths, and the live
 * stream's `sections` event.
 */
import type { IsoTime } from "../time/index.ts";

declare const brand: unique symbol;

const NO_SECTION = 0;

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

/** A Section's ID: a positive whole number, never used again once the Section is deleted. */
export type SectionId = number & { readonly [brand]: "SectionId" };

/**
 * Whether `value` is a positive whole number; if so, it is a `SectionId`.
 * @param value The number to check.
 * @returns Whether `value` is a `SectionId`.
 */
export function isSectionId(value: number): value is SectionId {
  return Number.isSafeInteger(value) && value > NO_SECTION;
}

/** The rule every Section's name follows, once trimmed, in UTF-16 code units as `String.length` counts them. */
export const sectionNameLength = { maximum: 80, minimum: 1 } as const;

/** One of a person's Sections, as the server shows it. */
export interface Section {
  readonly id: SectionId;
  /** 1–80 characters. Two Sections may share a name. */
  readonly name: string;
  readonly collapsed: boolean;
  /** The channels in it, sorted by name, without any deleted one. A channel is in at most one of a person's Sections. */
  readonly channels: readonly ChannelName[];
}

/** The answer to every Section route: all of the caller's Sections as they now stand, in the caller's order. */
export interface SectionsResponse {
  readonly sections: readonly Section[];
}

/** The body of `POST /v1/sections`. The server trims and checks the name. */
export interface CreateSectionRequest {
  readonly name: string;
}

/**
 * The body of `PATCH /v1/sections/:id`: what to change, leaving the rest. `position` is the Section's new place in the
 * caller's order, counted from 0; past the end is last.
 */
export interface ChangeSectionRequest {
  readonly name?: string;
  readonly collapsed?: boolean;
  readonly position?: number;
}

/**
 * All of the caller's Sections as they now stand, sent on every stream of the caller's when any session of theirs
 * changes one, or a deleted channel in one of them is restored. It replaces the Sections held before. It has no SSE `id`.
 */
export interface SectionsEvent extends SectionsResponse {
  readonly type: "sections";
}

/** `GET /v1/sections` lists the caller's Sections; `POST /v1/sections` makes one, last. Humans only. */
export const sectionsPath = "/v1/sections";

/** `PATCH /v1/sections/:id` renames, collapses, expands or moves one of the caller's Sections; `DELETE` deletes it. */
export const sectionPath = "/v1/sections/:id";

/** `PUT /v1/channels/:name/section`, with `{ section }`: puts a channel in that one of the caller's Sections, or in none for `null`. */
export const channelSectionPath = "/v1/channels/:name/section";

/**
 * The codes the channel routes refuse with: a name in use (409), a missing channel (404), and a change by someone
 * who is neither an admin nor the channel's creator (403); and the Section routes' one, a Section the caller doesn't have
 * (404).
 */
export const channelErrorCodes = [
  "channel_exists",
  "channel_not_found",
  "channel_creator_only",
  "section_not_found",
] as const;
