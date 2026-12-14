import { FormDialog, InputField } from "../../design-system/controls.tsx";
import type { RoleDialog, RoleDialogs, RoleSending } from "../../board/index.ts";
import { useCallback, useContext } from "react";
import { Alert } from "../../design-system/content.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { RoleName } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";

const TEXT = {
  create: {
    busy: "Creating…",
    button: "Create",
    description: "A message mentions everyone in it at once with @ and its name. Add its members once it's made.",
    failed: "Couldn't create the role",
    field: "Role name",
    help: "Lowercase letters, digits or -, a name no identity or role has.",
    title: "Create a role",
  },
  rename: {
    busy: "Renaming…",
    button: "Rename",
    description: "Messages already posted keep the name they were written with.",
    failed: "Couldn't rename the role",
    field: "New name",
    help: "Lowercase letters, digits or -, a name no identity or role has.",
    title: "Rename the role",
  },
} as const;

type Named = Extract<RoleDialog, { readonly kind: "create" | "rename" }>;

interface RoleNameDialogProps {
  readonly dialog: Named;
  readonly dialogs: RoleDialogs;
  readonly sending: RoleSending;
}

function errorOf(sending: RoleSending, failed: string): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return `${failed} (${sending.code}): ${sending.message}`;
}

export function RoleNameDialog(props: RoleNameDialogProps): ReactNode {
  const { dialog, dialogs, sending } = props;
  const words = TEXT[dialog.kind];
  const { ask: land } = useContext(LandingContext);
  const handleCancel = dialogs.close;
  const handleEdit = dialogs.edit;
  const handleSubmit = useCallback(() => {
    dialogs.submit((role: RoleName | null) => {
      if (role !== null) {
        globalThis.location.hash = hrefOf({ name: "role", role });
        land();
      }
    });
  }, [dialogs, land]);
  const error = errorOf(sending, words.failed);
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
        help={words.help}
        kind="text"
        label={words.field}
        onEdit={handleEdit}
        required
        value={dialog.name}
      />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
