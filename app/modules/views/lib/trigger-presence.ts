import type { Presence, TriggerResult } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";
import { timeAgo } from "../../format/index.ts";

function outcomeOf({ error, status }: TriggerResult): string {
  if (typeof status === "number") {
    return textOf("presence.http", { status });
  }
  return error ?? textOf("presence.unreachable");
}

function unreachableText(result: TriggerResult): string {
  return textOf("presence.unreachableDetail", { ago: timeAgo(result.at), outcome: outcomeOf(result) });
}

function isUnreachable(presence: Presence): boolean {
  return !presence.online && typeof presence.unreachable === "object";
}

function unreachableOf(presence: Presence): string | null {
  const result = presence.unreachable ?? null;
  if (presence.online || result === null) {
    return null;
  }
  return unreachableText(result);
}

function reachText(presence: Presence): string | null {
  if (presence.online && presence.wakesOnMention === true) {
    return textOf("presence.wakesOnMention");
  }
  return unreachableOf(presence);
}

export { isUnreachable, reachText };
