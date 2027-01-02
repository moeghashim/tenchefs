import type { LoginAlert } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";

type AdminActEvent = Extract<LoginAlert["login"], { readonly kind: "admin act" }>;

const ACTS = {
  deactivated: "adminAct.deactivated",
  "revoked a session": "adminAct.revokedSession",
  "revoked an agent key": "adminAct.revokedKey",
  "revoked an agent session": "adminAct.revokedAgentSession",
  "sent a login link": "adminAct.sentLoginLink",
} as const;

const ACTS_ON = {
  deactivated: "adminActOn.deactivated",
  "revoked a session": "adminActOn.revokedSession",
  "revoked an agent key": "adminActOn.revokedKey",
  "revoked an agent session": "adminActOn.revokedAgentSession",
  "sent a login link": "adminActOn.sentLoginLink",
} as const;

export function adminActText({ act, agent }: AdminActEvent): string {
  if (typeof agent !== "string") {
    return textOf(ACTS[act]);
  }
  return textOf(ACTS_ON[act], { agent });
}
