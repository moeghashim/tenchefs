import type { ActionMenuParts, MenuChoice } from "../../design-system/messages.tsx";
import type { Keymap } from "../../keymap/index.ts";
import type { Section } from "../../sdk/index.ts";
import type { SectionEditing } from "../../board/index.ts";
import { movedPosition } from "./section-keys.ts";
import { useMemo } from "react";
import { useSections } from "./use-sections.ts";

const TEXT = { delete: "Delete", rename: "Rename" } as const;
const MOVES = {
  down: { icon: "move-down", label: "Move down" },
  up: { icon: "move-up", label: "Move up" },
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
    ...MOVES[step],
    disabled: position === null,
    href: null,
    keys: keymap.shortcutOf(MOVE_KEYS[step]),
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
      label: TEXT.rename,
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
      label: TEXT.delete,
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
      label: `${section.name} actions`,
    }),
    [keymap, section, sectionEditing, sections],
  );
}

export { useSectionMenu };
