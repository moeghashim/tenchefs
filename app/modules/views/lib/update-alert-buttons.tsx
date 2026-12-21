import { ButtonRow, QuietButton } from "../../design-system/controls.tsx";
import { QuietLink } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { UpdateAlertRelease } from "../../sdk/index.ts";

const TEXT = { update: "Update", whatsNew: "What's new" } as const;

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
      {pressable && handleUpdate !== null && <QuietButton onClick={handleUpdate}>{TEXT.update}</QuietButton>}
      <QuietLink href={update.whatsNew}>{TEXT.whatsNew}</QuietLink>
      {props.children}
    </ButtonRow>
  );
}
