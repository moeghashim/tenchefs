import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted, QuietLink } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function SetupLinkEnded(): ReactNode {
  return (
    <Card>
      <CardHeader>
        <Heading>{textOf("setupLinkEnded.gone")}</Heading>
        <Muted>{textOf("setupLinkEnded.help")}</Muted>
      </CardHeader>
      <CardBody>
        <QuietLink href="#/login">{textOf("setupLinkEnded.logIn")}</QuietLink>
      </CardBody>
    </Card>
  );
}
