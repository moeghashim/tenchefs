import type { ReactNode } from "react";
import { SectionDeleteConfirm } from "./section-delete-confirm.tsx";
import type { SectionEditing } from "../../board/index.ts";
import { SectionNameDialog } from "./section-name-dialog.tsx";
import { SectionPlaceDialog } from "./section-place-dialog.tsx";
import { SectionRefusal } from "./section-refusal.tsx";
import { useSyncExternalStore } from "react";

interface SectionDialogsProps {
  readonly editing: SectionEditing;
}

export function SectionDialogs(props: SectionDialogsProps): ReactNode {
  const { editing } = props;
  const { dialog, refusal, sending } = useSyncExternalStore(editing.subscribe, editing.snapshot);
  if (dialog.kind === "delete") {
    return <SectionDeleteConfirm editing={editing} name={dialog.name} sending={sending} />;
  }
  if (dialog.kind === "place") {
    return <SectionPlaceDialog channel={dialog.channel} chosen={dialog.section} editing={editing} sending={sending} />;
  }
  if (dialog.kind === "closed") {
    return <SectionRefusal refusal={refusal} />;
  }
  return <SectionNameDialog dialog={dialog} editing={editing} sending={sending} />;
}
