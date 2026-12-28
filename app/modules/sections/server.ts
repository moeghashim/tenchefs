/**
 * Each person's own Sections (GLOSSARY.md) on the backend. Their wire types, `SectionId` and paths are with the
 * channels they group, in `channels/index.ts`.
 *
 * `Sections` is the service over `Storage`, which `sectionsLayer` provides: every change answers all of the person's
 * Sections as they then stand, in their order, and `changed` publishes them with whose they are, for the live stream.
 * `sectionsHolding(channel)` keeps a person's Sections when one of them holds the channel, else none.
 * `sectionRoutes` are the routes that list, make, change and delete the caller's Sections and put channels in them.
 * Only a human has any: an agent gets 403 `human_only`. They sit behind the server's token gate. The two Schemas are
 * the live stream's `sections` event and every route's answer.
 */
export { Sections, sectionRoutes, sectionsHolding, sectionsLayer } from "./lib/server/sections.ts";
export { SectionsEventSchema, SectionsResponseSchema } from "./lib/server/wire.ts";
