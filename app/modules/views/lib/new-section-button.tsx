import { HeadingButton } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import { useSyncExternalStore } from "react";

const TEXT = { create: "New Section" } as const;

interface NewSectionButtonProps {
  readonly editing: SectionEditing;
}

export function NewSectionButton(props: NewSectionButtonProps): ReactNode {
  const { editing } = props;
  const { dialog } = useSyncExternalStore(editing.subscribe, editing.snapshot);
  const handleOpen = editing.openCreate;
  return (
    <HeadingButton
      expanded={dialog.kind === "create"}
      focused={false}
      icon="section"
      label={TEXT.create}
      onClick={handleOpen}
    />
  );
}
