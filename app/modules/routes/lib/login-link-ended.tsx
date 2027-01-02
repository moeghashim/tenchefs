import { Alert, Heading, Muted, QuietLink } from "../../design-system/content.tsx";
import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import type { LoginLinkState } from "../../board/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface LoginLinkEndedProps {
  readonly state: LoginLinkState;
}

function refusalOf(state: LoginLinkState): string | null {
  if (state.status !== "refused") {
    return null;
  }
  return textOf("loginLinkEnded.couldntLogIn", { code: state.refusal.code, message: state.refusal.message });
}

function titleOf(refusal: string | null): string {
  if (refusal === null) {
    return textOf("loginLinkEnded.gone");
  }
  return textOf("loginLinkEnded.refused");
}

export function LoginLinkEnded(props: LoginLinkEndedProps): ReactNode {
  const refusal = refusalOf(props.state);
  return (
    <Card>
      <CardHeader>
        <Heading>{titleOf(refusal)}</Heading>
        <Muted>{textOf("loginLinkEnded.help")}</Muted>
      </CardHeader>
      <CardBody>
        {refusal !== null && <Alert>{refusal}</Alert>}
        <QuietLink href="#/login">{textOf("loginLinkEnded.logIn")}</QuietLink>
      </CardBody>
    </Card>
  );
}
