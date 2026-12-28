import type { ChannelName, Section, SectionId } from "../../sdk/index.ts";
import { ChoiceList, FormDialog } from "../../design-system/controls.tsx";
import { useCallback, useContext, useMemo } from "react";
import { Alert } from "../../design-system/content.tsx";
import { LandingContext } from "../../landing/index.ts";
import type { ReactNode } from "react";
import type { SectionEditing } from "../../board/index.ts";
import type { SectionSending } from "./section-sending.ts";
import { hrefOf } from "../../paths/index.ts";
import { sendingError } from "./section-sending.ts";
import { useSections } from "./use-sections.ts";

const TEXT = {
  busy: "Moving…",
  button: "Move",
  description: "Only your own sidebar changes. A channel is in one Section at most.",
  failed: "Couldn't move the channel",
  label: "Section",
  none: "No Section",
} as const;

const NO_SECTION = "";
const SIDEBAR = 'nav[aria-label="Sidebar"]';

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
    { label: TEXT.none, value: NO_SECTION },
  ];
}

function placeAfter(channel: ChannelName, section: SectionId | null): () => unknown {
  return () =>
    globalThis.document.querySelector(`${SIDEBAR} a[href="${hrefOf({ channel, name: "channel" })}"]`) ??
    globalThis.document.querySelector(`${SIDEBAR} button[data-section="${String(section)}"]`);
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
      watch(placeAfter(channel, chosen));
    });
  }, [channel, chosen, editing, watch]);
  const error = sendingError({ failed: TEXT.failed, sending });
  return (
    <FormDialog
      busy={sending.status === "sending"}
      busyButton={TEXT.busy}
      button={TEXT.button}
      description={TEXT.description}
      disabled={false}
      onCancel={handleCancel}
      onSubmit={handleSubmit}
      open
      title={`Move #${channel} to a Section`}
    >
      <ChoiceList choices={choices} label={TEXT.label} onChoose={handleChoose} value={String(chosen ?? NO_SECTION)} />
      {error !== null && <Alert>{error}</Alert>}
    </FormDialog>
  );
}
