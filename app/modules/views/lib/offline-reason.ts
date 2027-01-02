import type { OfflineReason } from "../../presence/index.ts";
import type { PlainTextKey } from "../../text/index.ts";
import { textOf } from "../../text/index.ts";

const REASONS = {
  "connection lost": "offlineReason.connectionLost",
  deactivated: "offlineReason.deactivated",
  left: "offlineReason.left",
  "session expired": "offlineReason.sessionExpired",
  "session revoked": "offlineReason.sessionRevoked",
  "token rotated": "offlineReason.tokenRotated",
  "trigger failed": "offlineReason.triggerFailed",
  "wake run failed": "offlineReason.wakeRunFailed",
} as const satisfies Readonly<Record<OfflineReason, PlainTextKey>>;

export function offlineReasonText(reason: OfflineReason): string {
  return textOf(REASONS[reason]);
}
