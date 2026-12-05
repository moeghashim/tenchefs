/**
 * An agent's Offline alerts setting: on by default, and its owner turns it off for an agent that is expected to go
 * offline, such as one on a laptop (Matt, 2026-11-30, board msg 9669, #1061). Its route and the check for it.
 */
import type { Identity } from "./index.ts";

/**
 * `PUT /v1/identities/:name/offline-alerts` (only the agent's owner) turns its offline alerts on; `DELETE` turns them
 * off and clears its current one. Both answer `IdentityResponse`. A human is refused with 403 `identity_kind`, anyone
 * but the owner with 403 `not_owner`.
 */
export const identityOfflineAlertsPath = "/v1/identities/:name/offline-alerts";

/**
 * Whether an offline of `identity` raises an offline alert for its owner: an agent that isn't a No-reply and whose owner
 * hasn't turned its offline alerts off.
 *
 * @param identity The identity.
 * @returns `true` for an agent whose offline alerts are on.
 */
export function offlineAlertsOn(identity: Readonly<Identity>): boolean {
  return identity.kind === "agent" && identity.noReply !== true && identity.offlineAlerts !== false;
}
