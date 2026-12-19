import type { Channel, ChannelResponse, ListChannelsResponse, ListedChannel } from "../../index.ts";
import { channelNamePattern, descriptionLength, isChannelName } from "../../index.ts";
import type { IsoTime } from "../../../time/index.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import { Schema } from "effect";
import { matchesWire } from "../../../http/index.ts";

const ChannelNameSchema = Schema.String.check(Schema.isPattern(channelNamePattern).abort()).pipe(
  Schema.refine(isChannelName, { identifier: "ChannelName" }),
);

const DescriptionSchema = Schema.String.check(
  Schema.isBetweenLength(descriptionLength.minimum, descriptionLength.maximum),
);

const ChannelSchema = matchesWire<Channel>()(
  Schema.Struct({
    createdAt: IsoTimeSchema,
    description: Schema.optionalKey(DescriptionSchema),
    name: ChannelNameSchema,
  }),
);

const ListedChannelSchema = matchesWire<ListedChannel>()(
  Schema.Struct({ ...ChannelSchema.fields, subscribed: Schema.Boolean }),
);

interface NewChannel extends Readonly<typeof CreateChannelRequestSchema.Type> {
  readonly createdAt: IsoTime;
}

function stampedChannel({ createdAt, description, name }: NewChannel): Channel {
  if (typeof description === "string") {
    return { createdAt, description, name };
  }
  return { createdAt, name };
}

export const CreateChannelRequestSchema = Schema.Struct({
  description: Schema.optionalKey(DescriptionSchema),
  name: ChannelNameSchema,
});

export const UpdateChannelRequestSchema = Schema.Struct({ description: Schema.NullOr(DescriptionSchema) });

export const ListChannelsQuerySchema = Schema.Struct({ subscribed: Schema.optionalKey(Schema.Literal("true")) });

export const ChannelResponseSchema = matchesWire<ChannelResponse>()(Schema.Struct({ channel: ChannelSchema }));

export const ListChannelsResponseSchema = matchesWire<ListChannelsResponse>()(
  Schema.Struct({ channels: Schema.Array(ListedChannelSchema) }),
);

export { ChannelNameSchema, ChannelSchema, stampedChannel };
