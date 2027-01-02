import { Button, ButtonRow } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useStay } from "./use-stay.ts";

interface LoginLinkAnswersProps {
  readonly switching: boolean;
  readonly onSwitch: () => void;
}

function switchLabel(switching: boolean): string {
  if (switching) {
    return textOf("loginLinkAnswers.switching");
  }
  return textOf("loginLinkAnswers.switch");
}

export function LoginLinkAnswers(props: LoginLinkAnswersProps): ReactNode {
  const { switching } = props;
  const handleStay = useStay();
  const handleSwitch = props.onSwitch;
  return (
    <ButtonRow>
      <Button disabled={switching} focused onClick={handleStay} tone="quiet">
        {textOf("loginLinkAnswers.stay")}
      </Button>
      <Button disabled={switching} onClick={handleSwitch}>
        {switchLabel(switching)}
      </Button>
    </ButtonRow>
  );
}
