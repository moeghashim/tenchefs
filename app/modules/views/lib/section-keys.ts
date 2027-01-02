import type { Section, SectionId } from "../../sdk/index.ts";
import type { Act } from "../../keymap/index.ts";
import type { SectionEditing } from "../../board/index.ts";
import { textOf } from "../../text/index.ts";

const STEPS = { down: 1, up: -1 } as const;
const FIRST = 0;

const SAID = {
  atEnd: { down: "sectionKeys.alreadyLast", up: "sectionKeys.alreadyFirst" },
  moved: { down: "sectionKeys.movedDown", up: "sectionKeys.movedUp" },
} as const;

type SectionStep = keyof typeof STEPS;

interface SectionKeys {
  readonly announce: (text: string) => void;
  readonly sectionEditing: SectionEditing;
  readonly sections: readonly Section[];
}

interface Moving {
  readonly section: SectionId;
  readonly sections: readonly Section[];
  readonly step: SectionStep;
}

function movedPosition({ section, sections, step }: Moving): number | null {
  const position = sections.findIndex((each) => each.id === section) + STEPS[step];
  if (position < FIRST || position >= sections.length) {
    return null;
  }
  return position;
}

function onSection(keys: SectionKeys, act: (section: Section) => void): Act {
  return ({ target }) => {
    if (!(target instanceof HTMLButtonElement)) {
      return false;
    }
    const section = keys.sections.find((each) => String(each.id) === target.dataset["section"]) ?? null;
    if (section === null) {
      return false;
    }
    act(section);
    return true;
  };
}

function moveSection(keys: SectionKeys, step: SectionStep): Act {
  return onSection(keys, ({ id, name }) => {
    const position = movedPosition({ section: id, sections: keys.sections, step });
    if (position === null) {
      keys.announce(textOf(SAID.atEnd[step], { name }));
      return;
    }
    keys.sectionEditing.change(id, { position });
    keys.announce(textOf(SAID.moved[step], { name }));
  });
}

type SectionAction = "deleteSection" | "moveSectionDown" | "moveSectionUp" | "renameSection" | "toggleSection";

function sectionActions(keys: SectionKeys): Readonly<Record<SectionAction, Act>> {
  const { sectionEditing } = keys;
  return {
    deleteSection: onSection(keys, sectionEditing.openDelete),
    moveSectionDown: moveSection(keys, "down"),
    moveSectionUp: moveSection(keys, "up"),
    renameSection: onSection(keys, sectionEditing.openRename),
    toggleSection: onSection(keys, ({ collapsed, id }) => {
      sectionEditing.change(id, { collapsed: !collapsed });
    }),
  };
}

export { type SectionKeys, movedPosition, sectionActions };
