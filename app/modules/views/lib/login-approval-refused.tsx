import { AgentJoinApprovalBody } from "./agent-join-approval-body.tsx";
import type { AgentJoinApprovals } from "../../board/index.ts";
import { Alert } from "../../design-system/content.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

const NOT_A_LOGIN = "login_request_not_found";

interface LoginApprovalRefusedProps {
  readonly agentJoinApprovals: AgentJoinApprovals;
  readonly refusal: { readonly code: string; readonly message: string };
  readonly userCode: string;
}

export function LoginApprovalRefused(props: LoginApprovalRefusedProps): ReactNode {
  const { refusal, userCode } = props;
  if (refusal.code === NOT_A_LOGIN) {
    return <AgentJoinApprovalBody approval={props.agentJoinApprovals.forCode(userCode)} userCode={userCode} />;
  }
  return (
    <CardBody>
      <Alert>
        {textOf("loginApprovalRefused.couldntShowThisLogin", { code: refusal.code, message: refusal.message })}
      </Alert>
    </CardBody>
  );
}
