import { FormDialog, InputField } from "../../design-system/controls.tsx";
import type { SectionDialog, SectionEditing } from "../../board/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { SectionSending } from "./section-sending.ts";
import { sendingError } from "./section-sending.ts";
import { useCallback } from "react";

const TEXT = {
  create: {
    busy: "Creating…",
    button: "Create",
    description: "A Section groups channels in your own sidebar. Nobody else sees it.",
    failed: "Couldn't create the Section",
    title: "New Section",
  },
  rename: {
    busy: "Renaming…",
    button: "Rename",
    description: "Only your own sidebar changes.",
    failed: "Couldn't rename the Section",
    title: "Rename the Section",
  },
} as const;

const FIELD = { help: "Up to 80 characters.", label: "Section name" } as const;

interface SectionNameDialogProps {
  readonly dialog: Extract<SectionDialog, { readonly kind: "create" | "rename" }>;
  readonly editing: SectionEditing;
  readonly sending: SectionSending;
}

export function SectionNameDialog(props: SectionNameDialogProps): ReactNode {
  const { dialog, editing, sending } = props;
  const words = TEXT[dialog.kind];
  const handleCancel = editing.close;
  const handleEdit = editing.edit;
  const handleSubmit = useCallback(() => {
    editing.submit(null);
  }, [editing]);
  const error = sendingError({ failed: words.failed, sending });
  return (
    <FormDialog
      busy={sending.status === "sending"}
      busyButton={words.busy}
      button={words.button}
      description={words.description}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open
      title={words.title}
    >
      <InputField
        error={null}
        help={FIELD.help}
        kind="text"
        label={FIELD.label}
        onEdit={handleEdit}
        required
        value={dialog.name}
      />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
