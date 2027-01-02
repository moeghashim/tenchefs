import type { Identity } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";

export function kindOf(identity: Identity): string {
  if (identity.kind === "human") {
    return textOf("kindOf.human");
  }
  return textOf("kindOf.agentOwnedBy", { owner: identity.owner });
}

export function memberKindOf(identity: Identity): string {
  if (identity.kind === "human") {
    return textOf("kindOf.person");
  }
  return kindOf(identity);
}
