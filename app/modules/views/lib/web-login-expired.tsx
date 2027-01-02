import { Button, ButtonRow } from "../../design-system/controls.tsx";
import { CardBody } from "../../design-system/layout.tsx";
import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

interface WebLoginExpiredProps {
  readonly onBack: () => void;
  readonly onStart: () => void;
}

export function WebLoginExpired(props: WebLoginExpiredProps): ReactNode {
  const handleBack = props.onBack;
  const handleStart = props.onStart;
  return (
    <CardBody>
      <Muted>{textOf("webLoginExpired.expired")}</Muted>
      <ButtonRow>
        <Button focused onClick={handleStart}>
          {textOf("webLoginExpired.again")}
        </Button>
        <Button onClick={handleBack}>{textOf("webLoginExpired.back")}</Button>
      </ButtonRow>
    </CardBody>
  );
}
