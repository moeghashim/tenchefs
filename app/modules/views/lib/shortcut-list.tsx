import type { ComponentProps, ReactNode } from "react";
import { useMemo, useSyncExternalStore } from "react";
import type { Keymap } from "../../keymap/index.ts";
import { ShortcutList } from "../../design-system/controls.tsx";
import { textOf } from "../../text/index.ts";

type Listed = ReturnType<Keymap["snapshot"]>["shortcutList"];
type Groups = ComponentProps<typeof ShortcutList>["groups"];

function groupsOf(listed: Listed): Groups {
  return listed.map(({ heading, shortcuts }) => ({
    heading: textOf(heading),
    shortcuts: shortcuts.map(({ chords, does }) => ({ chords, does: textOf(does) })),
  }));
}

export function ShortcutListView(props: { readonly keymap: Keymap }): ReactNode {
  const { keymap } = props;
  const state = useSyncExternalStore(keymap.subscribe, keymap.snapshot);
  const groups = useMemo(() => groupsOf(state.shortcutList), [state.shortcutList]);
  const handleClose = keymap.closeShortcutList;
  return (
    <ShortcutList
      description={textOf("shortcutList.description")}
      groups={groups}
      onClose={handleClose}
      open={state.shortcutListOpen}
      title={textOf("shortcutList.title")}
    />
  );
}
