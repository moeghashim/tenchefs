import { assetStoreCheckPath, assetStoreUsagePath } from "../../asset-store/index.ts";
import { isAssetStoreCheckResponse, isAssetStoreUsageResponse } from "./generated/validators.js";
import type { AssetStoreCalls } from "../../asset-store/index.ts";
import type { ClientConnection } from "./request.ts";
import { getJson } from "./request.ts";

function assetStoreCalls(server: ClientConnection): AssetStoreCalls {
  return {
    assetStoreUsage: async () => {
      const usage = await getJson(server, assetStoreUsagePath, isAssetStoreUsageResponse);
      return usage;
    },
    checkAssetStore: async () => {
      const check = await getJson(server, assetStoreCheckPath, isAssetStoreCheckResponse);
      return check;
    },
  };
}

export { assetStoreCalls };
