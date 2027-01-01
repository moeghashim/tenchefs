import type { MenuChoice } from "../../design-system/messages.tsx";
import { useMemo } from "react";

const TEXT = { logOut: "Log out" } as const;

function useLogOutChoice(onLogOut: () => void): readonly MenuChoice[] {
  return useMemo(
    () => [{ href: null, icon: "log-out", keys: null, label: TEXT.logOut, onSelect: onLogOut }],
    [onLogOut],
  );
}

export { useLogOutChoice };
