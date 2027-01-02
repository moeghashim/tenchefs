import type { AgentKeyView } from "../../logins/index.ts";
import type { AgentKeysSnapshot } from "../../composer/index.ts";
import { textOf } from "../../text/index.ts";
import { timeOf } from "../../format/index.ts";

function lastUsedOf(key: AgentKeyView): string {
  const at = key.lastUsedAt ?? null;
  if (at === null) {
    return textOf("keyWords.neverUsed");
  }
  return textOf("keyWords.lastUsed", { time: timeOf(at).full });
}

function expiryOf(key: AgentKeyView): string {
  const at = key.expiresAt ?? null;
  if (at === null) {
    return textOf("keyWords.neverExpires");
  }
  return textOf("keyWords.expires", { time: timeOf(at).full });
}

function keyDetail(key: AgentKeyView): string {
  return [key.name, textOf("keyWords.made", { time: timeOf(key.madeAt).full }), lastUsedOf(key), expiryOf(key)].join(
    " · ",
  );
}

type Failed = "keyWords.listFailed" | "keyWords.makeFailed" | "keyWords.revokeFailed";

function refusalWords(failed: Failed, step: AgentKeysSnapshot["making"]): string | null {
  if (step.status !== "failed") {
    return null;
  }
  return textOf(failed, { code: step.code, message: step.message });
}

function listingAlert(state: AgentKeysSnapshot): string | null {
  return refusalWords("keyWords.listFailed", state.listing);
}

function makingAlert(state: AgentKeysSnapshot): string | null {
  return refusalWords("keyWords.makeFailed", state.making);
}

function revokingAlert(state: AgentKeysSnapshot): string | null {
  return refusalWords("keyWords.revokeFailed", state.revoking);
}

export { keyDetail, listingAlert, makingAlert, revokingAlert };
