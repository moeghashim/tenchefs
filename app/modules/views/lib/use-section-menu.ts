import type { ActionMenuParts, MenuChoice } from "../../design-system/messages.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { Section } from "../../sdk/index.ts";
import type { SectionEditing } from "../../board/index.ts";
import { movedPosition } from "./section-keys.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";
import { useSections } from "./use-sections.ts";

const MOVES = {
  down: { icon: "move-down", label: "sectionMenu.moveDown" },
  up: { icon: "move-up", label: "sectionMenu.moveUp" },
} as const;
const MOVE_KEYS = { down: "moveSectionDown", up: "moveSectionUp" } as const;

interface SectionMenuOf {
  readonly keymap: Keymap;
  readonly section: Section;
  readonly sectionEditing: SectionEditing;
}

interface MenuOf extends SectionMenuOf {
  readonly sections: readonly Section[];
}

function moveChoice({ keymap, section, sectionEditing, sections }: MenuOf, step: "down" | "up"): MenuChoice {
  const position = movedPosition({ section: section.id, sections, step });
  return {
    disabled: position === null,
    href: null,
    icon: MOVES[step].icon,
    keys: keymap.shortcutOf(MOVE_KEYS[step]),
    label: textOf(MOVES[step].label),
    onSelect: () => {
      if (position !== null) {
        sectionEditing.change(section.id, { position });
      }
    },
  };
}

function choicesOf(menu: MenuOf): readonly MenuChoice[] {
  const { keymap, section, sectionEditing } = menu;
  return [
    {
      href: null,
      icon: "rename-section",
      keys: keymap.shortcutOf("renameSection"),
      label: textOf("sectionMenu.rename"),
      onSelect: () => {
        sectionEditing.openRename(section);
      },
    },
    moveChoice(menu, "up"),
    moveChoice(menu, "down"),
    {
      destructive: true,
      href: null,
      icon: "delete-section",
      keys: keymap.shortcutOf("deleteSection"),
      label: textOf("sectionMenu.delete"),
      onSelect: () => {
        sectionEditing.openDelete(section);
      },
    },
  ];
}

function useSectionMenu({ keymap, section, sectionEditing }: SectionMenuOf): ActionMenuParts {
  const sections = useSections();
  return useMemo(
    () => ({
      choices: choicesOf({ keymap, section, sectionEditing, sections }),
      label: textOf("sectionMenu.actions", { name: section.name }),
    }),
    [keymap, section, sectionEditing, sections],
  );
}

export { useSectionMenu };
