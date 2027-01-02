import { FormDialog, InputField } from "../../design-system/controls.tsx";
import type { SectionDialog, SectionEditing } from "../../board/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { SectionSending } from "./section-sending.ts";
import { sendingError } from "./section-sending.ts";
import { textOf } from "../../text/index.ts";
import { useCallback } from "react";

const WORDS = {
  create: {
    busy: "sectionNameDialog.create.busy",
    button: "sectionNameDialog.create.button",
    description: "sectionNameDialog.create.description",
    failed: "sectionNameDialog.create.failed",
    title: "sectionNameDialog.create.title",
  },
  rename: {
    busy: "sectionNameDialog.rename.busy",
    button: "sectionNameDialog.rename.button",
    description: "sectionNameDialog.rename.description",
    failed: "sectionNameDialog.rename.failed",
    title: "sectionNameDialog.rename.title",
  },
} as const;

interface SectionNameDialogProps {
  readonly dialog: Extract<SectionDialog, { readonly kind: "create" | "rename" }>;
  readonly editing: SectionEditing;
  readonly sending: SectionSending;
}

export function SectionNameDialog(props: SectionNameDialogProps): ReactNode {
  const { dialog, editing, sending } = props;
  const words = WORDS[dialog.kind];
  const handleCancel = editing.close;
  const handleEdit = editing.edit;
  const handleSubmit = useCallback(() => {
    editing.submit(null);
  }, [editing]);
  const error = sendingError({ failed: words.failed, sending });
  return (
    <FormDialog
      busy={sending.status === "sending"}
      busyButton={textOf(words.busy)}
      button={textOf(words.button)}
      description={textOf(words.description)}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open
      title={textOf(words.title)}
    >
      <InputField
        error={null}
        help={textOf("sectionNameDialog.help")}
        kind="text"
        label={textOf("sectionNameDialog.label")}
        onEdit={handleEdit}
        required
        value={dialog.name}
      />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
