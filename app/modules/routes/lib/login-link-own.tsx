import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted } from "../../design-system/content.tsx";
import { Button } from "../../design-system/controls.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { useStay } from "./use-stay.ts";

const TEXT = {
  inbox: "Go to your inbox",
  unused:
    "This login link is for you, so it wasn't used up: it still logs you in once, on another device, until it expires.",
} as const;

interface LoginLinkOwnProps {
  readonly me: IdentityName;
}

export function LoginLinkOwn(props: LoginLinkOwnProps): ReactNode {
  const handleInbox = useStay();
  return (
    <Card>
      <CardHeader>
        <Heading>{`You're already logged in as @${props.me}`}</Heading>
      </CardHeader>
      <CardBody>
        <Muted>{TEXT.unused}</Muted>
        <Button focused onClick={handleInbox}>
          {TEXT.inbox}
        </Button>
      </CardBody>
    </Card>
  );
}
