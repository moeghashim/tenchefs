import { Schema, SchemaTransformation } from "effect";
import type { Section, SectionsEvent, SectionsResponse } from "../../../channels/index.ts";
import { isSectionId, sectionNameLength } from "../../../channels/index.ts";
import { ChannelNameSchema } from "../../../channels/server.ts";
import { matchesWire } from "../../../http/index.ts";

const FIRST_POSITION = 0;

const PositionSchema = Schema.Int.check(Schema.isGreaterThanOrEqualTo(FIRST_POSITION));

const SectionIdSchema = Schema.Int.pipe(Schema.refine(isSectionId, { identifier: "SectionId" }));

const SectionNameSchema = Schema.String.check(
  Schema.isTrimmed({ message: "Use no space at either end." }),
  Schema.isBetweenLength(sectionNameLength.minimum, sectionNameLength.maximum, { message: "Use 1-80 characters." }),
);

const SentSectionNameSchema = Schema.String.pipe(Schema.decodeTo(SectionNameSchema, SchemaTransformation.trim()));

const SectionSchema = matchesWire<Section>()(
  Schema.Struct({
    channels: Schema.Array(ChannelNameSchema),
    collapsed: Schema.Boolean,
    id: SectionIdSchema,
    name: SectionNameSchema,
  }),
);

export const CreateSectionRequestSchema = Schema.Struct({ name: SentSectionNameSchema });

export const ChangeSectionRequestSchema = Schema.Struct({
  collapsed: Schema.optionalKey(Schema.Boolean),
  name: Schema.optionalKey(SentSectionNameSchema),
  position: Schema.optionalKey(PositionSchema),
});

export const PlaceChannelRequestSchema = Schema.Struct({ section: Schema.NullOr(SectionIdSchema) });

export const SectionsResponseSchema = matchesWire<SectionsResponse>()(
  Schema.Struct({ sections: Schema.Array(SectionSchema) }),
);

export const SectionsEventSchema = matchesWire<SectionsEvent>()(
  Schema.Struct({ sections: Schema.Array(SectionSchema), type: Schema.Literal("sections") }),
);
