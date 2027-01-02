import { Card, CardBody, CardHeader } from "../../design-system/layout.tsx";
import { Heading } from "../../design-system/content.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import { LoginLinkAnswers } from "./login-link-answers.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface LoginLinkQuestionProps {
  readonly me: IdentityName;
  readonly person: IdentityName;
  readonly switching: boolean;
  readonly onSwitch: () => void;
}

export function LoginLinkQuestion(props: LoginLinkQuestionProps): ReactNode {
  const { me, person } = props;
  const handleSwitch = props.onSwitch;
  return (
    <Card>
      <CardHeader>
        <Heading>{textOf("loginLinkQuestion.switchTo", { person })}</Heading>
      </CardHeader>
      <CardBody>
        <p className="text-sm">{textOf("loginLinkQuestion.youreLoggedInAsLog", { me, person })}</p>
        <LoginLinkAnswers onSwitch={handleSwitch} switching={props.switching} />
      </CardBody>
    </Card>
  );
}
