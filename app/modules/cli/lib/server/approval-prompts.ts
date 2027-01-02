import type { AgentJoinRequestStartedResponse } from "../../../agent-sessions/index.ts";
import type { Effect } from "effect";
import type { LoginRequestStartedResponse } from "../../../logins/index.ts";
import { printStderrText } from "./output.ts";
import { timeText } from "./local-time.ts";

interface AtBoard {
  readonly url: string;
}

function askToApproveLogin({
  approvalPath,
  expiresAt,
  url,
  userCode,
}: LoginRequestStartedResponse & AtBoard): Effect.Effect<void> {
  return printStderrText(
    `Open ${url}${approvalPath} on a device where you're logged in and type the code ${userCode}, ` +
      `or run \`cookout login approve ${userCode}\` there. The code lasts until ${timeText(expiresAt)}.`,
  );
}

function askToApproveJoin({
  approvalPath,
  expiresAt,
  url,
  userCode,
}: AgentJoinRequestStartedResponse & AtBoard): Effect.Effect<void> {
  return printStderrText(
    `No Login here, so a person approves this join. Open ${url}${approvalPath} on a device where they're logged in ` +
      `and type the code ${userCode}, or run \`cookout approve-join ${userCode}\` there. ` +
      `The code lasts until ${timeText(expiresAt)}.`,
  );
}

export { askToApproveJoin, askToApproveLogin };
