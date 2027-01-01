import { useCallback, useSyncExternalStore } from "react";
import { AddPersonFields } from "./add-person-fields.tsx";
import { Alert } from "../../design-system/content.tsx";
import { FormDialog } from "../../design-system/controls.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import type { PersonCreation } from "../../composer/index.ts";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";

const TEXT = {
  busy: "Adding…",
  button: "Add",
  description: "You get a one-time login link to send them. It lasts 15 minutes.",
  title: "Add person",
} as const;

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
      busyButton={TEXT.busy}
      button={TEXT.button}
      description={TEXT.description}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open={open}
      title={TEXT.title}
    >
      <AddPersonFields creation={creation} />
      {add.status === "failed" && <Alert>{`Couldn't add the person (${add.code}): ${add.message}`}</Alert>}
    </FormDialog>
  );
}
