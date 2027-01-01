import { Button, ButtonRow } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import { useStay } from "./use-stay.ts";

const TEXT = { stay: "Stay", switch: "Switch", switching: "Switching…" } as const;

interface LoginLinkAnswersProps {
  readonly switching: boolean;
  readonly onSwitch: () => void;
}

function switchLabel(switching: boolean): string {
  if (switching) {
    return TEXT.switching;
  }
  return TEXT.switch;
}

export function LoginLinkAnswers(props: LoginLinkAnswersProps): ReactNode {
  const { switching } = props;
  const handleStay = useStay();
  const handleSwitch = props.onSwitch;
  return (
    <ButtonRow>
      <Button disabled={switching} focused onClick={handleStay} tone="quiet">
        {TEXT.stay}
      </Button>
      <Button disabled={switching} onClick={handleSwitch}>
        {switchLabel(switching)}
      </Button>
    </ButtonRow>
  );
}
