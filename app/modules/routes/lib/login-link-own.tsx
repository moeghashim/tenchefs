import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted } from "../../design-system/content.tsx";
import { Button } from "../../design-system/controls.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useStay } from "./use-stay.ts";

interface LoginLinkOwnProps {
  readonly me: IdentityName;
}

export function LoginLinkOwn(props: LoginLinkOwnProps): ReactNode {
  const handleInbox = useStay();
  return (
    <Card>
      <CardHeader>
        <Heading>{textOf("loginLinkOwn.youreAlreadyLoggedInAs", { me: props.me })}</Heading>
      </CardHeader>
      <CardBody>
        <Muted>{textOf("loginLinkOwn.unused")}</Muted>
        <Button focused onClick={handleInbox}>
          {textOf("loginLinkOwn.inbox")}
        </Button>
      </CardBody>
    </Card>
  );
}
