import type { ChannelCreation } from "../../board/index.ts";
import { HeadingButton } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface NewChannelButtonProps {
  readonly creation: ChannelCreation;
}

export function NewChannelButton(props: NewChannelButtonProps): ReactNode {
  const { creation } = props;
  const state = useSyncExternalStore(creation.subscribe, creation.snapshot);
  const handleOpen = creation.open;
  const handleFocused = creation.settle;
  return (
    <HeadingButton
      expanded={state.open}
      focused={state.cancelled}
      label={textOf("newChannelButton.create")}
      onClick={handleOpen}
      onFocused={handleFocused}
    />
  );
}
