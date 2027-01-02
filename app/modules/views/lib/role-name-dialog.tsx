import { FormDialog, InputField } from "../../design-system/controls.tsx";
import type { RoleDialog, RoleDialogs, RoleSending } from "../../board/index.ts";
import { useCallback, useContext } from "react";
import { Alert } from "../../design-system/content.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { RoleName } from "../../sdk/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

const WORDS = {
  create: {
    busy: "roleNameDialog.create.busy",
    button: "roleNameDialog.create.button",
    description: "roleNameDialog.create.description",
    failed: "roleNameDialog.create.failed",
    field: "roleNameDialog.create.field",
    help: "roleNameDialog.create.help",
    title: "roleNameDialog.create.title",
  },
  rename: {
    busy: "roleNameDialog.rename.busy",
    button: "roleNameDialog.rename.button",
    description: "roleNameDialog.rename.description",
    failed: "roleNameDialog.rename.failed",
    field: "roleNameDialog.rename.field",
    help: "roleNameDialog.rename.help",
    title: "roleNameDialog.rename.title",
  },
} as const;

type Named = Extract<RoleDialog, { readonly kind: "create" | "rename" }>;

interface RoleNameDialogProps {
  readonly dialog: Named;
  readonly dialogs: RoleDialogs;
  readonly sending: RoleSending;
}

type Failed = "roleNameDialog.create.failed" | "roleNameDialog.rename.failed";

function errorOf(sending: RoleSending, failed: Failed): string | null {
  if (sending.status !== "failed") {
    return null;
  }
  return textOf(failed, { code: sending.code, message: sending.message });
}

export function RoleNameDialog(props: RoleNameDialogProps): ReactNode {
  const { dialog, dialogs, sending } = props;
  const words = WORDS[dialog.kind];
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
        help={textOf(words.help)}
        kind="text"
        label={textOf(words.field)}
        onEdit={handleEdit}
        required
        value={dialog.name}
      />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
