import { labelled, textOf } from "../../text/index.ts";
import { ConfirmDialog } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import type { SectionSending } from "./section-sending.ts";
import { sendingError } from "./section-sending.ts";
import { useCallback } from "react";

interface SectionDeleteConfirmProps {
  readonly editing: SectionEditing;
  readonly name: string;
  readonly sending: SectionSending;
}

export function SectionDeleteConfirm(props: SectionDeleteConfirmProps): ReactNode {
  const { editing, sending } = props;
  const handleCancel = editing.close;
  const handleConfirm = useCallback(() => {
    editing.submit(null);
  }, [editing]);
  return (
    <ConfirmDialog
      body={textOf("sectionDeleteConfirm.body")}
      confirm={textOf("sectionDeleteConfirm.confirm")}
      destructive
      error={sendingError({ failed: "sectionDeleteConfirm.failed", sending })}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      open
      pending={sending.status === "sending"}
      returnTo={`nav${labelled("regions.sidebar")} button${labelled("newSectionButton.create")}`}
      title={textOf("sectionDeleteConfirm.deleteTheSection", { name: props.name })}
    />
  );
}
