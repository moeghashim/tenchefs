import type { LiveConnectionDetail, Presence } from "../../sdk/index.ts";
import type { OfflineReason } from "../../presence/index.ts";
import { offlineReasonText } from "./offline-reason.ts";
import { reachText } from "./trigger-presence.ts";
import { textOf } from "../../text/index.ts";
import { timeAgo } from "../../format/index.ts";

function offlineLabel(presence: Presence): string {
  const at = presence.lastSeenAt ?? null;
  if (at === null) {
    return textOf("presence.offline");
  }
  return textOf("presence.offlineSeen", { ago: timeAgo(at) });
}

interface Warned extends Presence {
  readonly lastSeenAt: NonNullable<Presence["lastSeenAt"]>;
  readonly offlineReason: NonNullable<Presence["offlineReason"]>;
}

function warnedOf(presence: Presence): presence is Warned {
  return (
    !presence.online &&
    presence.warning === true &&
    typeof presence.lastSeenAt === "string" &&
    typeof presence.offlineReason === "string"
  );
}

function connectedLabel(presence: Presence): string {
  if (presence.online) {
    return textOf("presence.online");
  }
  if (warnedOf(presence)) {
    return textOf("presence.wentOffline");
  }
  return offlineLabel(presence);
}

function labelOf(presence: Presence): string {
  return reachText(presence) ?? connectedLabel(presence);
}

function onlineDetail(connection: LiveConnectionDetail): string {
  if (connection.via === "web") {
    return textOf("presence.onlineWeb");
  }
  const host = connection.host ?? null;
  if (host === null) {
    return textOf("presence.onlineWatching");
  }
  return textOf("presence.onlineWatchingFrom", { host });
}

function offlineBecause(reason: OfflineReason, at: string | null): string {
  const because = offlineReasonText(reason);
  if (at === null) {
    return textOf("presence.offlineBecause", { reason: because });
  }
  return textOf("presence.offlineBecauseSeen", { ago: timeAgo(at), reason: because });
}

function offlineDetail(presence: Presence): string {
  const at = presence.lastSeenAt ?? null;
  const reason = presence.offlineReason ?? null;
  if (reason !== null) {
    return offlineBecause(reason, at);
  }
  if (at === null) {
    return textOf("presence.offline");
  }
  return textOf("presence.offlineSeenDetail", { ago: timeAgo(at) });
}

function warningDetail(presence: Warned): string {
  return textOf("presence.wentOfflineDetail", {
    ago: timeAgo(presence.lastSeenAt),
    reason: offlineReasonText(presence.offlineReason),
  });
}

function connectedDetail(presence: Presence): string {
  if (warnedOf(presence)) {
    return warningDetail(presence);
  }
  if (!presence.online) {
    return offlineDetail(presence);
  }
  const connection = presence.connection ?? null;
  if (connection === null) {
    return textOf("presence.online");
  }
  return onlineDetail(connection);
}

function detailOf(presence: Presence): string {
  return reachText(presence) ?? connectedDetail(presence);
}

export { detailOf, labelOf, warnedOf };
