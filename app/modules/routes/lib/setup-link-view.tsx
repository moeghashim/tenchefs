import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading, Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { Session } from "../../board/index.ts";
import { SetupLinkEnded } from "./setup-link-ended.tsx";
import { SetupLinkForm } from "./setup-link-form.tsx";
import { textOf } from "../../text/index.ts";
import { useSetupLink } from "./use-setup-link.ts";

interface SetupLinkViewProps {
  readonly session: Session;
  readonly secret: string;
}

export function SetupLinkView(props: SetupLinkViewProps): ReactNode {
  const state = useSetupLink(props.session);
  if (state.outcome.status === "gone") {
    return <SetupLinkEnded />;
  }
  return (
    <Card>
      <CardHeader>
        <Heading>{textOf("setupLinkView.title")}</Heading>
        <Muted>{textOf("setupLinkView.description")}</Muted>
      </CardHeader>
      <CardBody>
        <SetupLinkForm secret={props.secret} setupLink={props.session.setupLink} state={state} />
      </CardBody>
    </Card>
  );
}
