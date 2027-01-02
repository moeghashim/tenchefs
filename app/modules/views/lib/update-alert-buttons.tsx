import { ButtonRow, QuietButton } from "../../design-system/controls.tsx";
import { QuietLink } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { UpdateAlertRelease } from "../../sdk/index.ts";
import { textOf } from "../../text/index.ts";

interface UpdateAlertButtonsProps {
  readonly update: UpdateAlertRelease;
  readonly onUpdate: (() => void) | undefined;
  readonly children?: ReactNode;
}

export function UpdateAlertButtons(props: UpdateAlertButtonsProps): ReactNode {
  const { update } = props;
  const handleUpdate = props.onUpdate ?? null;
  const pressable = update.inPlace && !("failed" in update);
  return (
    <ButtonRow>
      {pressable && handleUpdate !== null && (
        <QuietButton onClick={handleUpdate}>{textOf("updateAlertButtons.update")}</QuietButton>
      )}
      <QuietLink href={update.whatsNew}>{textOf("updateAlertButtons.whatsNew")}</QuietLink>
      {props.children}
    </ButtonRow>
  );
}
