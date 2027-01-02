import { Button, TokenText } from "../../design-system/controls.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { WebLoginState } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

interface WebLoginWaitingProps {
  readonly waiting: Extract<WebLoginState, { readonly status: "waiting" }>;
  readonly onBack: () => void;
}

export function WebLoginWaiting(props: WebLoginWaitingProps): ReactNode {
  const { approvalUrl, expiresAt, userCode } = props.waiting;
  const handleBack = props.onBack;
  return (
    <CardBody>
      <TokenText label={textOf("webLoginWaiting.code")} token={userCode} />
      <Muted>{textOf("webLoginWaiting.typeItAtOnA", { approvalUrl, userCode })}</Muted>
      <Muted>{textOf("webLoginWaiting.theCodeLastsUntil", { expiresAt })}</Muted>
      <Muted>{textOf("webLoginWaiting.waiting")}</Muted>
      <Button focused onClick={handleBack}>
        {textOf("webLoginWaiting.back")}
      </Button>
    </CardBody>
  );
}
