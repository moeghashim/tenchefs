import type { LoginApprovalState, LoginRequest } from "../../board/index.ts";
import { ApprovalRequestDetailsView } from "./approval-request-details.tsx";
import { Button } from "../../design-system/controls.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

type ShownStatus = Exclude<LoginApprovalState["status"], "loading" | "refused">;

interface LoginRequestShownProps {
  readonly loginRequest: LoginRequest;
  readonly onApprove: () => void;
  readonly status: ShownStatus;
}

export function LoginRequestShown(props: LoginRequestShownProps): ReactNode {
  const { loginRequest, onApprove } = props;
  return (
    <CardBody>
      <ApprovalRequestDetailsView details={loginRequest} />
      <Muted>{textOf("loginRequestShown.theCodeLastsUntil", { expiresAt: loginRequest.expiresAt })}</Muted>
      {props.status === "approved" && <Muted>{textOf("loginRequestShown.approved")}</Muted>}
      {props.status !== "approved" && (
        <Button disabled={props.status === "approving"} onClick={onApprove}>
          {textOf("loginRequestShown.approve")}
        </Button>
      )}
    </CardBody>
  );
}
