import { useEffect, useMemo } from "react";
import type { Keymap } from "../../keymap/index.ts";
import type { MenuChoice } from "../../design-system/messages.tsx";
import type { SessionList } from "../../board/index.ts";
import type { SessionView } from "../../logins/index.ts";
import { textOf } from "../../text/index.ts";

interface SessionMenuOf {
  readonly keymap: Keymap;
  readonly session: SessionView;
  readonly sessionList: SessionList;
  readonly onLogOut: () => void;
}

function rowOf(session: SessionView): () => Element | null {
  return () => globalThis.document.querySelector(`tr[data-session="${CSS.escape(session.id)}"]`);
}

type EndChoice = MenuChoice & { readonly href: null; readonly onSelect: () => void };

function choiceOf({ keymap, onLogOut, session, sessionList }: SessionMenuOf): EndChoice {
  const keys = keymap.shortcutOf("endSession");
  if (session.current) {
    return { href: null, icon: "log-out", keys, label: textOf("sessionMenu.logOut"), onSelect: onLogOut };
  }
  function revoke(): void {
    sessionList.askRevoke(session);
  }
  return { destructive: true, href: null, icon: "revoke", keys, label: textOf("sessionMenu.revoke"), onSelect: revoke };
}

function useSessionMenu({ keymap, onLogOut, session, sessionList }: SessionMenuOf): readonly MenuChoice[] {
  const choice = useMemo(
    () => choiceOf({ keymap, onLogOut, session, sessionList }),
    [keymap, onLogOut, session, sessionList],
  );
  useEffect(
    () =>
      keymap.bind({
        actions: {
          endSession: () => {
            choice.onSelect();
            return true;
          },
        },
        scope: "session row",
        within: rowOf(session),
      }),
    [choice, keymap, session],
  );
  return useMemo(() => [choice], [choice]);
}

export { type SessionMenuOf, useSessionMenu };
