import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted } from "../../design-system/content.tsx";
import type { LoginLinkState, Session } from "../../board/index.ts";
import { LoginLinkEnded } from "./login-link-ended.tsx";
import { LoginLinkOwn } from "./login-link-own.tsx";
import { LoginLinkQuestion } from "./login-link-question.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useLoginLink } from "./use-login-link.ts";

interface LoginLinkViewProps {
  readonly session: Session;
  readonly secret: string;
}

function isEnded(state: LoginLinkState): boolean {
  return state.status === "gone" || state.status === "refused";
}

function waitingFor(state: LoginLinkState): string {
  if (state.status === "opening") {
    return textOf("loginLinkView.opening");
  }
  return textOf("loginLinkView.redeeming");
}

export function LoginLinkView(props: LoginLinkViewProps): ReactNode {
  const state = useLoginLink(props);
  if (isEnded(state)) {
    return <LoginLinkEnded state={state} />;
  }
  if (state.status === "asking") {
    const handleSwitch = props.session.loginLink.switchPerson;
    return (
      <LoginLinkQuestion me={state.me} onSwitch={handleSwitch} person={state.person} switching={state.switching} />
    );
  }
  if (state.status === "own") {
    return <LoginLinkOwn me={state.me} />;
  }
  return (
    <Card>
      <CardHeader>
        <Heading>{waitingFor(state)}</Heading>
      </CardHeader>
      <CardBody>
        <Muted>{waitingFor(state)}</Muted>
      </CardBody>
    </Card>
  );
}
