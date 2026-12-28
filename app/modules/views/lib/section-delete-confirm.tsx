import { ConfirmDialog } from "../../design-system/controls.tsx";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import type { SectionSending } from "./section-sending.ts";
import { sendingError } from "./section-sending.ts";
import { useCallback } from "react";

const NEW_SECTION = 'nav[aria-label="Sidebar"] button[aria-label="New Section"]';

const TEXT = {
  body: "Its channels go back in the plain Channels list. No channel is deleted.",
  confirm: "Delete",
  failed: "Couldn't delete the Section",
} as const;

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
      body={TEXT.body}
      confirm={TEXT.confirm}
      destructive
      error={sendingError({ failed: TEXT.failed, sending })}
      onCancel={handleCancel}
      onConfirm={handleConfirm}
      open
      pending={sending.status === "sending"}
      returnTo={NEW_SECTION}
      title={`Delete the Section ${props.name}?`}
    />
  );
}
