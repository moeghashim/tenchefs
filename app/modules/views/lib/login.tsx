import { Card, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted } from "../../design-system/content.tsx";
import { LoginBody } from "./login-body.tsx";
import type { ReactNode } from "react";
import type { Session } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

interface LoginProps {
  readonly session: Session;
}

export function LoginView(props: LoginProps): ReactNode {
  return (
    <Card>
      <CardHeader>
        <Heading>{textOf("login.title")}</Heading>
        <Muted>{textOf("login.description")}</Muted>
      </CardHeader>
      <LoginBody session={props.session} />
    </Card>
  );
}
