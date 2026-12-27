/**
 * The asset store's check and usage on the wire, shared by the server, the SDK and the CLI (mattpocock/cookout#1304):
 * what the database names that the asset store doesn't hold, what the asset store holds that nothing names, and how
 * much space it all takes. Both are read-only and for an admin.
 */
import type { AttachmentId } from "../attachments/index.ts";
import type { AvatarId } from "../avatars/index.ts";
import type { ChannelName } from "../channels/index.ts";
import type { IdentityName } from "../identities/index.ts";
import type { MessageId } from "../messages/index.ts";

/** An attachment as the asset store's check and usage list it, with the message it was posted on. */
export interface AssetStoreAttachment {
  readonly id: AttachmentId;
  /** The name it was posted with. */
  readonly name: string;
  /** Its size in bytes. */
  readonly size: number;
  readonly channel: ChannelName;
  /** The message it was posted on. */
  readonly message: MessageId;
}

/** An avatar as the asset store's check lists it, with the identity that uses it. */
export interface AssetStoreAvatar {
  readonly id: AvatarId;
  readonly identity: IdentityName;
}

/** Something the asset store holds that nothing in the database names, by its key there: a file name or an S3 key. */
export interface AssetStoreObject {
  readonly key: string;
  /** Its size in bytes. */
  readonly size: number;
}

/** The answer to `GET /v1/asset-store/check`. */
export interface AssetStoreCheckResponse {
  /** What the database names that the asset store doesn't hold: `count` is both lists together. */
  readonly missing: {
    readonly count: number;
    readonly attachments: readonly AssetStoreAttachment[];
    readonly avatars: readonly AssetStoreAvatar[];
  };
  /** What the asset store holds that nothing on the board uses: `count` is both lists together. */
  readonly unreferenced: {
    readonly count: number;
    /** The attachments of deleted messages, whose bytes are kept. A deleted channel's aren't here: a restore needs them. */
    readonly attachments: readonly AssetStoreAttachment[];
    /** Everything else, such as an old avatar whose removal failed. */
    readonly others: readonly AssetStoreObject[];
  };
}

/** How many things the asset store holds, and their size in bytes together. */
export interface AssetStoreTotal {
  readonly count: number;
  readonly size: number;
}

/** What one channel's attachments take in the asset store. */
export interface AssetStoreChannelUsage extends AssetStoreTotal {
  readonly channel: ChannelName;
}

/** The answer to `GET /v1/asset-store/usage`: `total` is `channels`, `avatars` and `unreferenced` together. */
export interface AssetStoreUsageResponse {
  readonly total: AssetStoreTotal;
  /** The channels with attachments, deleted channels included, largest first. */
  readonly channels: readonly AssetStoreChannelUsage[];
  readonly avatars: AssetStoreTotal;
  /** What `GET /v1/asset-store/check` lists as unreferenced. */
  readonly unreferenced: AssetStoreTotal;
  /** The largest attachments, at most 10, largest first. */
  readonly largest: readonly AssetStoreAttachment[];
}

/** `GET /v1/asset-store/check`: what is missing from the asset store and what in it is unreferenced, for an admin. */
export const assetStoreCheckPath = "/v1/asset-store/check";

/** `GET /v1/asset-store/usage`: how much space the asset store takes, for an admin. */
export const assetStoreUsagePath = "/v1/asset-store/usage";

/** The calls an admin makes on the asset store. The SDK's `CookoutClient` has them. */
export interface AssetStoreCalls {
  /**
   * `GET /v1/asset-store/check`, admin only: the attachments and avatars the database names that the asset store
   * doesn't hold, and what the asset store holds that nothing names. It changes nothing.
   */
  readonly checkAssetStore: () => Promise<AssetStoreCheckResponse>;
  /** `GET /v1/asset-store/usage`, admin only: the total size, each channel's, and the largest attachments. */
  readonly assetStoreUsage: () => Promise<AssetStoreUsageResponse>;
}
