import { FormDialog, InputField } from "../../design-system/controls.tsx";
import { useCallback, useContext, useSyncExternalStore } from "react";
import type { AgentCreation } from "../../composer/index.ts";
import { Alert } from "../../design-system/content.tsx";
import type { IdentityName } from "../../sdk/index.ts";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

function isOpener(button: unknown): boolean {
  return button instanceof Element && button.textContent === textOf("createAgentDialog.title");
}

function opener(): Element | null {
  return [...globalThis.document.querySelectorAll("header button")].find((button: unknown) => isOpener(button)) ?? null;
}

interface CreateAgentDialogProps {
  readonly creation: AgentCreation;
}

interface Handlers {
  readonly handleCancel: () => void;
  readonly handleSubmit: () => void;
}

function useCreateAgentHandlers(creation: AgentCreation): Handlers {
  const { ask: land, watch } = useContext(LandingContext);
  const handleCancel = useCallback(() => {
    watch(opener);
    creation.close();
  }, [creation, watch]);
  const handleSubmit = useCallback(() => {
    creation.create((identity: IdentityName) => {
      globalThis.location.hash = hrefOf({ identity, name: "profile" });
      land();
    });
  }, [creation, land]);
  return { handleCancel, handleSubmit };
}

export function CreateAgentDialog(props: CreateAgentDialogProps): ReactNode {
  const { creation } = props;
  const state = useSyncExternalStore(creation.subscribe, creation.snapshot);
  const { handleCancel, handleSubmit } = useCreateAgentHandlers(creation);
  const handleEdit = creation.edit;
  const handleEditDisplayName = creation.editDisplayName;
  const { create } = state;
  return (
    <FormDialog
      busy={create.status === "creating"}
      busyButton={textOf("createAgentDialog.busy")}
      button={textOf("createAgentDialog.button")}
      description={textOf("createAgentDialog.description")}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open={state.open}
      title={textOf("createAgentDialog.title")}
    >
      <InputField
        error={null}
        help={null}
        kind="text"
        label={textOf("createAgentDialog.field")}
        onEdit={handleEdit}
        required
        value={state.text}
      />
      <InputField
        error={null}
        help={textOf("createAgentDialog.displayNameHelp")}
        kind="text"
        label={textOf("createAgentDialog.displayName")}
        onEdit={handleEditDisplayName}
        required
        value={state.displayName}
      />
      {create.status === "failed" && (
        <Alert>
          {textOf("createAgentDialog.couldntCreateTheAgent", { code: create.code, message: create.message })}
        </Alert>
      )}
    </FormDialog>
  );
}
