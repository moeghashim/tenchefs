import { Alert, Muted } from "../../design-system/content.tsx";
import type { Session, SessionState, WebLoginState } from "../../board/index.ts";
import { Button } from "../../design-system/controls.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import type { Refusal } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";

const LOGIN_EXPIRED = "login_expired";

type Choosing = Exclude<WebLoginState, { readonly status: "waiting" | "expired" }>;

function refusalLine(refusal: Refusal): string {
  if (refusal.code === LOGIN_EXPIRED) {
    return textOf("loginCards.ended");
  }
  return textOf("loginCards.couldntLogIn", { code: refusal.code, message: refusal.message });
}

interface LoginCardsProps {
  readonly session: Session;
  readonly shown: Choosing;
  readonly state: Extract<SessionState, { readonly status: "logged-out" }>;
}

export function LoginCards(props: LoginCardsProps): ReactNode {
  const { shown, state } = props;
  const handleApprove = props.session.webLogin.start;
  return (
    <>
      <CardBody>
        <Button disabled={shown.status === "starting"} focused onClick={handleApprove}>
          {textOf("loginCards.approve")}
        </Button>
        <Muted>{textOf("loginCards.approveHow")}</Muted>
        {shown.status === "refused" && (
          <Alert>
            {textOf("loginCards.couldntStartALogin", { code: shown.refusal.code, message: shown.refusal.message })}
          </Alert>
        )}
        {state.refusal !== null && <Alert>{refusalLine(state.refusal)}</Alert>}
      </CardBody>
      <CardBody>
        <Muted>{textOf("loginCards.link")}</Muted>
      </CardBody>
    </>
  );
}
