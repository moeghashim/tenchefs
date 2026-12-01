import type { FeederCalls, OfflineAlertsCalls } from "../../identities/client.ts";
import type { ClientConnection } from "./request.ts";
import type { IdentityResponse } from "../../identities/index.ts";
import { identityFeederPath } from "../../identities/feeders.ts";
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
): FeederCalls<IdentityResponse> & OfflineAlertsCalls<IdentityResponse> {
  return {
    makeFeeder: flagCall(server, "PUT", identityFeederPath),
    removeFeeder: flagCall(server, "DELETE", identityFeederPath),
    turnOffOfflineAlerts: flagCall(server, "DELETE", identityOfflineAlertsPath),
    turnOnOfflineAlerts: flagCall(server, "PUT", identityOfflineAlertsPath),
  };
}

export { agentFlagCalls };
