import { useCallback, useSyncExternalStore } from "react";
import { AddPersonFields } from "./add-person-fields.tsx";
import { Alert } from "../../design-system/content.tsx";
import { FormDialog } from "../../design-system/controls.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { PersonCreation } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

interface AddPersonDialogProps {
  readonly creation: PersonCreation;
}

export function AddPersonDialog(props: AddPersonDialogProps): ReactNode {
  const { creation } = props;
  const { add, open } = useSyncExternalStore(creation.subscribe, creation.snapshot);
  const handleCancel = creation.close;
  const handleSubmit = useCallback(() => {
    creation.add((identity: IdentityName) => {
      globalThis.location.hash = hrefOf({ identity, name: "profile" });
    });
  }, [creation]);
  return (
    <FormDialog
      busy={add.status === "adding"}
      busyButton={textOf("addPersonDialog.busy")}
      button={textOf("addPersonDialog.button")}
      description={textOf("addPersonDialog.description")}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open={open}
      title={textOf("addPersonDialog.title")}
    >
      <AddPersonFields creation={creation} />
      {add.status === "failed" && (
        <Alert>{textOf("addPersonDialog.couldntAddThePerson", { code: add.code, message: add.message })}</Alert>
      )}
    </FormDialog>
  );
}
