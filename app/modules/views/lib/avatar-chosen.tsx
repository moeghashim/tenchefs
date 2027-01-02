import { AvatarPreview, Button, ButtonRow } from "../../design-system/controls.tsx";
import { useCallback, useContext } from "react";
import type { AvatarChoice } from "../../composer/index.ts";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

const PICKER = "[data-avatar-picker]";

interface AvatarChosenProps {
  readonly agent: boolean;
  readonly choice: AvatarChoice;
  readonly preview: string;
  readonly saving: boolean;
}

export function AvatarChosen(props: AvatarChosenProps): ReactNode {
  const { choice } = props;
  const { watch } = useContext(LandingContext);
  const handleSave = useCallback(() => {
    watch(PICKER);
    choice.save();
  }, [choice, watch]);
  const handleCancel = useCallback(() => {
    watch(PICKER);
    choice.cancel();
  }, [choice, watch]);
  return (
    <>
      <AvatarPreview agent={props.agent} alt={textOf("avatarChosen.preview")} src={props.preview} />
      <ButtonRow>
        <Button disabled={props.saving} onClick={handleSave}>
          {textOf("avatarChosen.save")}
        </Button>
        <Button disabled={props.saving} onClick={handleCancel}>
          {textOf("avatarChosen.cancel")}
        </Button>
      </ButtonRow>
    </>
  );
}
