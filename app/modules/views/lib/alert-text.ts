import type { InboxAlert, LoginAlert, OfflineAlert, PublicId, TriggerFailure, UpdateAlert } from "../../sdk/index.ts";
import { adminActText } from "./admin-act.ts";
import { answerTextOf } from "./trigger-answer.ts";
import { offlineReasonText } from "./offline-reason.ts";
import { textOf } from "../../text/index.ts";
import { timeOf } from "../../format/index.ts";

const RECOVERED = {
  "not recovered": "alertText.notRecovered",
  resumed: "alertText.resumed",
  "started fresh": "alertText.startedFresh",
} as const;

function outcomeOf(failure: TriggerFailure): string {
  return answerTextOf({ answer: failure, silent: textOf("alertText.noAnswer") });
}

function alertTextOf(alert: OfflineAlert): string {
  const { agent, recovery, trigger = null } = alert;
  if (typeof recovery === "string") {
    return textOf(RECOVERED[recovery], { agent });
  }
  if (trigger === null) {
    return textOf("alertText.wentOffline", { agent, reason: offlineReasonText(alert.offlineReason) });
  }
  return textOf("alertText.unreachable", { agent, message: trigger.message, outcome: outcomeOf(trigger) });
}

interface Back {
  readonly alert: OfflineAlert;
  readonly ago: string;
  readonly raised: string;
}

function triggerBackText({ ago, alert, raised }: Back): string {
  if ("backOnlineAt" in alert) {
    return textOf("alertText.reachedAgain", { ago, raised });
  }
  return textOf("alertText.stillUnreachable", { raised });
}

function backTextOf(back: Back): string {
  const { ago, alert, raised } = back;
  if (alert.offlineReason === "trigger failed") {
    return triggerBackText(back);
  }
  if ("backOnlineAt" in alert) {
    return textOf("alertText.backOnline", { ago, raised });
  }
  return textOf("alertText.stillOffline", { raised });
}

function isLoginAlert(alert: InboxAlert): alert is LoginAlert {
  return "login" in alert;
}

function isUpdateAlert(alert: InboxAlert): alert is UpdateAlert {
  return "update" in alert;
}

function whereOf(kind: "web" | "cli", where: string): string {
  if (kind === "cli") {
    return textOf("alertText.cliOn", { where });
  }
  return where;
}

type LoginEvent = LoginAlert["login"];

function actedText(login: Extract<LoginEvent, { readonly kind: "admin act" }>, at: string): string {
  const act = adminActText(login);
  if (!("admin" in login)) {
    return textOf("alertText.consoleActed", { act, at });
  }
  return textOf("alertText.adminActed", { act, admin: login.admin, at });
}

function loginTextOf({ login, raisedAt }: LoginAlert): string {
  const at = timeOf(raisedAt).short;
  if (login.kind === "admin act") {
    return actedText(login, at);
  }
  const where = whereOf(login.sessionKind, login.where);
  const details = [where, login.clientIp, at].filter(Boolean).join(", ");
  if (login.via === "login link") {
    return textOf("alertText.newLinkLogin", { details });
  }
  return textOf("alertText.newLogin", { details });
}

function liveSessionOf({ login }: LoginAlert): PublicId | null {
  if (login.kind === "admin act" || login.ended) {
    return null;
  }
  return login.session;
}

interface Raised {
  readonly alert: LoginAlert;
  readonly raised: string;
}

function sessionTextOf({ alert: { login }, raised }: Raised): string {
  if (login.kind === "admin act") {
    return raised;
  }
  if (login.ended) {
    return textOf("alertText.ended", { raised });
  }
  return textOf("alertText.live", { raised });
}

export { alertTextOf, backTextOf, isLoginAlert, isUpdateAlert, liveSessionOf, loginTextOf, sessionTextOf };
