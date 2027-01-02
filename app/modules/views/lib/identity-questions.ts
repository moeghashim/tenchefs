import type { IdentityAction, IdentityActions } from "../../composer/index.ts";
import type { Identity } from "../../sdk/index.ts";
import { handledCommands } from "../../identities/client.ts";
import { textOf } from "../../text/index.ts";

interface Question {
  readonly title: string;
  readonly body: string;
  readonly confirm: string;
  readonly destructive: boolean;
}

type State = ReturnType<IdentityActions["snapshot"]>;

const NONE: Question = { body: "", confirm: "", destructive: false, title: "" };

const REFUSED = {
  deactivate: "identityQuestions.deactivateFailed",
  delete: "identityQuestions.deleteFailed",
  makeNoReply: "identityQuestions.makeNoReplyFailed",
  reactivate: "identityQuestions.reactivateFailed",
  removeNoReply: "identityQuestions.removeNoReplyFailed",
  revoke: "identityQuestions.revokeFailed",
  transfer: "identityQuestions.transferFailed",
} as const;

function deactivationWarning(identity: Identity): string {
  const { name } = identity;
  return handledCommands(identity)
    .map((command) => textOf("identityQuestions.deactivateHandler", { command, name }))
    .join(" ");
}

function deletionWarning(identity: Identity): string {
  return handledCommands(identity)
    .map((command) => textOf("identityQuestions.deleteHandler", { command }))
    .join(" ");
}

function noWarning(): string {
  return "";
}

const WARNINGS: Readonly<Record<IdentityAction, (identity: Identity) => string>> = {
  deactivate: deactivationWarning,
  delete: deletionWarning,
  makeNoReply: noWarning,
  reactivate: noWarning,
  removeNoReply: noWarning,
  revoke: noWarning,
  transfer: noWarning,
};

const QUESTIONS: Readonly<Record<IdentityAction, (name: string, to: string) => Question>> = {
  deactivate: (name) => ({
    body: textOf("identityQuestions.deactivateBody"),
    confirm: textOf("identityQuestions.deactivateConfirm", { name }),
    destructive: false,
    title: textOf("identityQuestions.deactivateTitle", { name }),
  }),
  delete: (name) => ({
    body: textOf("identityQuestions.deleteBody"),
    confirm: textOf("identityQuestions.deleteConfirm", { name }),
    destructive: true,
    title: textOf("identityQuestions.deleteTitle", { name }),
  }),
  makeNoReply: (name) => ({
    body: textOf("identityQuestions.makeNoReplyBody"),
    confirm: textOf("identityQuestions.makeNoReplyConfirm", { name }),
    destructive: false,
    title: textOf("identityQuestions.makeNoReplyTitle", { name }),
  }),
  reactivate: (name) => ({
    body: textOf("identityQuestions.reactivateBody"),
    confirm: textOf("identityQuestions.reactivateConfirm", { name }),
    destructive: false,
    title: textOf("identityQuestions.reactivateTitle", { name }),
  }),
  removeNoReply: (name) => ({
    body: textOf("identityQuestions.removeNoReplyBody"),
    confirm: textOf("identityQuestions.removeNoReplyConfirm", { name }),
    destructive: false,
    title: textOf("identityQuestions.removeNoReplyTitle", { name }),
  }),
  revoke: (name) => ({
    body: textOf("identityQuestions.revokeBody"),
    confirm: textOf("identityQuestions.revokeConfirm"),
    destructive: true,
    title: textOf("identityQuestions.revokeTitle", { name }),
  }),
  transfer: (name, to) => ({
    body: textOf("identityQuestions.transferBody", { to }),
    confirm: textOf("identityQuestions.transferConfirm", { to }),
    destructive: false,
    title: textOf("identityQuestions.transferTitle", { name, to }),
  }),
};

interface Asked {
  readonly state: State;
  readonly identity: Identity;
}

function questionOf({ identity, state }: Asked): Question {
  const action = state.confirming;
  if (action === null) {
    return NONE;
  }
  const question = QUESTIONS[action](identity.name, state.transferTo.trim());
  const body = [question.body, WARNINGS[action](identity)].filter((part) => part !== "").join(" ");
  return { ...question, body };
}

function refusalOf(state: State): string | null {
  const { action } = state;
  if (action.status !== "failed") {
    return null;
  }
  return textOf(REFUSED[action.action], { code: action.code, message: action.message });
}

export { questionOf, refusalOf };
