import type { ChannelCreation, ChannelCreationSnapshot, CreationState } from "../../board/index.ts";
import { InputField, PromptForm } from "../../design-system/controls.tsx";
import { useCallback, useContext } from "react";
import type { ChannelName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { usePromptKeys } from "./use-prompt-keys.ts";

interface NewChannelFormProps {
  readonly creation: ChannelCreation;
  readonly keymap: Keymap;
  readonly state: ChannelCreationSnapshot;
}

function errorOn(create: CreationState, field: "name" | "description"): string | null {
  if (create.status !== "failed" || create.field !== field) {
    return null;
  }
  return textOf("newChannelForm.couldntCreateTheChannel", { code: create.code, message: create.message });
}

export function NewChannelForm(props: NewChannelFormProps): ReactNode {
  const { creation, state } = props;
  const handleCancel = creation.close;
  const handleEditName = creation.editName;
  const handleEditDescription = creation.editDescription;
  const land = useContext(LandingContext).ask;
  const handleSubmit = useCallback(() => {
    creation.create((channel: ChannelName) => {
      globalThis.location.hash = hrefOf({ channel, name: "channel" });
      land();
    });
  }, [creation, land]);
  usePromptKeys({ keymap: props.keymap, label: textOf("newChannelForm.title"), onEscape: handleCancel });
  return (
    <PromptForm
      busy={state.create.status === "creating"}
      busyButton={textOf("newChannelForm.busy")}
      button={textOf("newChannelForm.button")}
      description={null}
      label={textOf("newChannelForm.title")}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      title={textOf("newChannelForm.title")}
    >
      <InputField
        error={errorOn(state.create, "name")}
        help={textOf("newChannelForm.nameHelp")}
        kind="text"
        label={textOf("newChannelForm.name")}
        onEdit={handleEditName}
        required
        value={state.name}
      />
      <InputField
        error={errorOn(state.create, "description")}
        help={textOf("newChannelForm.descriptionHelp")}
        kind="text"
        label={textOf("newChannelForm.description")}
        onEdit={handleEditDescription}
        required={false}
        value={state.description}
      />
    </PromptForm>
  );
}
