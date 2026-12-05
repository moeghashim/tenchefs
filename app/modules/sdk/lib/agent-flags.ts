import type { NoReplyCalls, OfflineAlertsCalls } from "../../identities/client.ts";
import type { ClientConnection } from "./request.ts";
import type { IdentityResponse } from "../../identities/index.ts";
import { identityNoReplyPath } from "../../identities/no-replies.ts";
import { identityOfflineAlertsPath } from "../../identities/offline-alerts.ts";
import { isIdentityResponse } from "./generated/validators.js";
import { send } from "./request.ts";

function flagCall(
  server: ClientConnection,
  method: "PUT" | "DELETE",
  path: string,
): (name: string) => Promise<IdentityResponse> {
  return async (name) => {
    const answer = await send(server, { isExpected: isIdentityResponse, method, params: { name }, path });
    return answer;
  };
}

function agentFlagCalls(
  server: ClientConnection,
): NoReplyCalls<IdentityResponse> & OfflineAlertsCalls<IdentityResponse> {
  return {
    makeNoReply: flagCall(server, "PUT", identityNoReplyPath),
    removeNoReply: flagCall(server, "DELETE", identityNoReplyPath),
    turnOffOfflineAlerts: flagCall(server, "DELETE", identityOfflineAlertsPath),
    turnOnOfflineAlerts: flagCall(server, "PUT", identityOfflineAlertsPath),
  };
}

export { agentFlagCalls };
