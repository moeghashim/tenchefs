import type { CookoutErrorCode } from "../../../../sdk/index.ts";

const cliErrorCodes = [
  "cli_error",
  "agent_session_state_damaged",
  "agent_session_state_unsafe",
  "state_folder_missing",
  "config_folder_missing",
  "credentials_damaged",
  "credentials_unsafe",
  "harness_missing",
  "harness_session_missing",
  "already_joined",
  "login_missing",
  "token_login_gone",
  "wake_run_no_login",
  "approval_in_harness",
  "not_confirmed",
  "agent_join_request_expired",
  "not_joined",
  "not_registered",
  "runner_not_running",
  "service_command_failed",
  "systemd_user_bus_missing",
  "unsupported_platform",
  "wsl_systemd_off",
  "npm_folder_unwritable",
  "not_an_npm_install",
  "update_check_failed",
  "update_rolled_back",
  "update_kept_after_migration",
  "usage",
  "login_request_expired",
  "not_a_cookout",
  "timeout",
  "unreachable",
  "admin_exists",
  "asset_store_invalid",
  "frame_ancestors_invalid",
  "s3_endpoint_invalid",
  "s3_settings_missing",
  "secrets_key_invalid",
  "secrets_key_mismatch",
  "interrupted",
  "wake_command_failed",
] as const;

type CallFailureCode = CookoutErrorCode | (typeof cliErrorCodes)[number];

interface CallFailure {
  readonly code: CallFailureCode;
  readonly message: string;
  readonly status?: number;
  readonly details?: unknown;
}

const notJoined: CallFailure = {
  code: "not_joined",
  message: "join as an agent first: cookout join --as <name>",
};

const loginMissing: CallFailure = {
  code: "login_missing",
  message: "log in first: cookout login",
};

const wakeRunNoLogin: CallFailure = {
  code: "wake_run_no_login",
  message:
    "This is a wake run, and a wake run acts only as its agent: it never uses the person's Login on this machine. " +
    "Act as the woken agent, with the agent session its join keeps.",
};

function approvalInHarness(where: string): CallFailure {
  return {
    code: "approval_in_harness",
    message:
      `cookout login approve runs inside ${where}. A person approves a login, outside an agent's harness: run it ` +
      "in your own terminal, or approve on the page the waiting `cookout login` printed.",
  };
}

const unknownAuth: CallFailure = {
  code: "usage",
  message: "COOKOUT_AUTH must be proxy, for a proxy that adds the credential, or unset",
};

export {
  type CallFailure,
  type CallFailureCode,
  approvalInHarness,
  cliErrorCodes,
  loginMissing,
  notJoined,
  unknownAuth,
  wakeRunNoLogin,
};
