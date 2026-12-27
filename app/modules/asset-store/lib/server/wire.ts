import type { AssetStoreCheckResponse, AssetStoreUsageResponse } from "../../index.ts";
import { attachmentIdPattern, isAttachmentId } from "../../../attachments/index.ts";
import { avatarIdPattern, isAvatarId } from "../../../avatars/index.ts";
import { ChannelNameSchema } from "../../../channels/server.ts";
import { IdentityNameSchema } from "../../../identities/server.ts";
import { MessageIdSchema } from "../../../messages/server.ts";
import { Schema } from "effect";
import { matchesWire } from "../../../http/index.ts";

const AttachmentIdSchema = Schema.String.check(Schema.isPattern(attachmentIdPattern)).pipe(
  Schema.refine(isAttachmentId, { identifier: "AttachmentId" }),
);

const AvatarIdSchema = Schema.String.check(Schema.isPattern(avatarIdPattern)).pipe(
  Schema.refine(isAvatarId, { identifier: "AvatarId" }),
);

const AttachmentSchema = Schema.Struct({
  channel: ChannelNameSchema,
  id: AttachmentIdSchema,
  message: MessageIdSchema,
  name: Schema.String,
  size: Schema.Int,
});

const AttachmentsSchema = Schema.Array(AttachmentSchema);

const AvatarSchema = Schema.Struct({ id: AvatarIdSchema, identity: IdentityNameSchema });

const ObjectSchema = Schema.Struct({ key: Schema.String, size: Schema.Int });

const MissingSchema = Schema.Struct({
  attachments: AttachmentsSchema,
  avatars: Schema.Array(AvatarSchema),
  count: Schema.Int,
});

const UnreferencedSchema = Schema.Struct({
  attachments: AttachmentsSchema,
  count: Schema.Int,
  others: Schema.Array(ObjectSchema),
});

const TotalSchema = Schema.Struct({ count: Schema.Int, size: Schema.Int });

const ChannelUsageSchema = Schema.Struct({ ...TotalSchema.fields, channel: ChannelNameSchema });

export const AssetStoreCheckResponseSchema = matchesWire<AssetStoreCheckResponse>()(
  Schema.Struct({ missing: MissingSchema, unreferenced: UnreferencedSchema }),
);

export const AssetStoreUsageResponseSchema = matchesWire<AssetStoreUsageResponse>()(
  Schema.Struct({
    avatars: TotalSchema,
    channels: Schema.Array(ChannelUsageSchema),
    largest: AttachmentsSchema,
    total: TotalSchema,
    unreferenced: TotalSchema,
  }),
);
