import type { ActionMenuParts, MenuChoice } from "./menu-parts.ts";
import { useCallback, useMemo, useRef } from "react";
import { ActionMenu } from "./action-menu.tsx";
import type { ReactNode } from "react";
import { usePersonKeys } from "./use-person-keys.ts";
import { usePersonMenu } from "./use-person-menu.ts";

const NO_MORE: readonly MenuChoice[] = [];

const UNKNOWN: Required<ActionMenuParts> = { buttonLabel: "", choices: [], label: "" };

const NONE = 0;

interface PersonMenuParts {
  readonly name: string;
  readonly profileHref: string;
  readonly inline: boolean;
  readonly moreChoices?: readonly MenuChoice[];
  readonly moreInTabOrder?: boolean;
  readonly children: ReactNode;
}

function shownOf(menu: Required<ActionMenuParts> | null): Required<ActionMenuParts> {
  if (menu === null) {
    return UNKNOWN;
  }
  return menu;
}

function choicesOf(known: readonly MenuChoice[], more: readonly MenuChoice[]): readonly MenuChoice[] {
  if (known.length === NONE) {
    return known;
  }
  return [...known, ...more];
}

export function PersonMenu(parts: PersonMenuParts): ReactNode {
  const menu = usePersonMenu({ name: parts.name, profileHref: parts.profileHref });
  const person = useRef<HTMLSpanElement>(null);
  const within = useCallback(() => person.current, []);
  usePersonKeys({ person: menu, within });
  const shown = shownOf(menu);
  const more = parts.moreChoices ?? NO_MORE;
  const choices = useMemo(() => choicesOf(shown.choices, more), [more, shown.choices]);
  return (
    <span className="contents" ref={person}>
      <ActionMenu
        buttonLabel={shown.buttonLabel}
        choices={choices}
        inline={parts.inline}
        label={shown.label}
        moreInTabOrder={parts.moreInTabOrder ?? true}
      >
        {parts.children}
      </ActionMenu>
    </span>
  );
}
