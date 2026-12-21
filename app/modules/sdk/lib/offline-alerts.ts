import { isBoardUpdateResponse, isOfflineAlertResponse } from "./generated/validators.js";
import type { ClientConnection } from "./request.ts";
import type { OfflineAlertCalls } from "../../inbox/client.ts";
import { boardUpdatePath } from "../../inbox/client.ts";
import { offlineAlertReadPath } from "../../inbox/index.ts";
import { send } from "./request.ts";

function offlineAlertCalls(server: ClientConnection): OfflineAlertCalls {
  return {
    markOfflineAlertRead: async (id) => {
      const params = { id: String(id) };
      const read = await send(server, {
        isExpected: isOfflineAlertResponse,
        method: "POST",
        params,
        path: offlineAlertReadPath,
      });
      return read;
    },
    updateBoard: async () => {
      const started = await send(server, { isExpected: isBoardUpdateResponse, method: "POST", path: boardUpdatePath });
      return started;
    },
  };
}

export { offlineAlertCalls };
