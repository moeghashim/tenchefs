import type { Identity, IdentityName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { RoleMemberBox } from "../../board/index.ts";
import { useEffect } from "react";

const NONE = 0;

interface MemberBoxKeys {
  readonly add: (identity: IdentityName) => void;
  readonly box: string;
  readonly clear: () => void;
  readonly keymap: Keymap;
  readonly memberBox: RoleMemberBox;
  readonly options: readonly Identity[];
}

function useMemberBoxKeys(keys: MemberBoxKeys): void {
  const { add, box, clear, keymap, memberBox, options } = keys;
  useEffect(
    () =>
      keymap.bind({
        actions: {
          addHighlighted: () => {
            const chosen = options.at(memberBox.snapshot().highlighted) ?? null;
            if (chosen === null) {
              return false;
            }
            add(chosen.name);
            return true;
          },
          clearMemberBox: () => {
            if (memberBox.snapshot().query === "") {
              return false;
            }
            clear();
            return true;
          },
          highlightNext: () => {
            memberBox.highlight("down", options.length);
            return options.length > NONE;
          },
          highlightPrevious: () => {
            memberBox.highlight("up", options.length);
            return options.length > NONE;
          },
        },
        scope: "member box",
        within: () => globalThis.document.querySelector(`#${box}`),
      }),
    [add, box, clear, keymap, memberBox, options],
  );
}

export { useMemberBoxKeys };
