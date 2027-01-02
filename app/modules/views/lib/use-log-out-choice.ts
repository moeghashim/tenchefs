import type { MenuChoice } from "../../design-system/messages.tsx";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";

function useLogOutChoice(onLogOut: () => void): readonly MenuChoice[] {
  return useMemo(
    () => [{ href: null, icon: "log-out", keys: null, label: textOf("logOutChoice.logOut"), onSelect: onLogOut }],
    [onLogOut],
  );
}

export { useLogOutChoice };
