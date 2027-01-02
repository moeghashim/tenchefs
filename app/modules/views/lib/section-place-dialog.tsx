import type { ChannelName, Section, SectionId } from "../../sdk/index.ts";
import { ChoiceList, FormDialog } from "../../design-system/controls.tsx";
import { useCallback, useContext, useMemo } from "react";
import { Alert } from "../../design-system/content.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import type { SectionSending } from "./section-sending.ts";
import { placedChannel } from "./placed-channel.ts";
import { sendingError } from "./section-sending.ts";
import { textOf } from "../../text/index.ts";
import { useSections } from "./use-sections.ts";

const NO_SECTION = "";

interface SectionPlaceDialogProps {
  readonly channel: ChannelName;
  readonly chosen: SectionId | null;
  readonly editing: SectionEditing;
  readonly sending: SectionSending;
}

interface Choice {
  readonly label: string;
  readonly value: string;
}

function choicesOf(sections: readonly Section[]): readonly Choice[] {
  return [
    ...sections.map((section) => ({ label: section.name, value: String(section.id) })),
    { label: textOf("sectionPlaceDialog.none"), value: NO_SECTION },
  ];
}

export function SectionPlaceDialog(props: SectionPlaceDialogProps): ReactNode {
  const { channel, chosen, editing, sending } = props;
  const sections = useSections();
  const { watch } = useContext(LandingContext);
  const choices = useMemo(() => choicesOf(sections), [sections]);
  const handleCancel = editing.close;
  const handleChoose = useCallback(
    (value: string) => {
      const ids = sections.map((section) => section.id);
      editing.choose(ids.find((id) => String(id) === value) ?? null);
    },
    [editing, sections],
  );
  const handleSubmit = useCallback(() => {
    editing.submit(() => {
      watch(placedChannel({ channel, section: chosen }));
    });
  }, [channel, chosen, editing, watch]);
  const error = sendingError({ failed: "sectionPlaceDialog.failed", sending });
  return (
    <FormDialog
      busy={sending.status === "sending"}
      busyButton={textOf("sectionPlaceDialog.busy")}
      button={textOf("sectionPlaceDialog.button")}
      description={textOf("sectionPlaceDialog.description")}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open
      title={textOf("sectionPlaceDialog.moveToASection", { channel })}
    >
      <ChoiceList
        choices={choices}
        label={textOf("sectionPlaceDialog.label")}
        onChoose={handleChoose}
        value={String(chosen ?? NO_SECTION)}
      />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
