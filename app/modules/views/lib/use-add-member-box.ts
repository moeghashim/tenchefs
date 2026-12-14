import type { Identity, IdentityName, RoleName } from "../../sdk/index.ts";
import type { MemberBoxSnapshot, RoleMemberBox, RoleSending } from "../../board/index.ts";
import { useCallback, useId, useMemo, useSyncExternalStore } from "react";
import type { Keymap } from "../../keymap/index.ts";
import { candidatesOf } from "./member-candidates.ts";
import { useMemberBoxKeys } from "./use-member-box-keys.ts";

const NONE = 0;
const IDLE: RoleSending = { status: "idle" };

interface AddMemberBoxStores {
  readonly memberBox: RoleMemberBox;
  readonly everyone: readonly Identity[];
  readonly keymap: Keymap;
  readonly members: readonly IdentityName[];
  readonly role: RoleName;
}

interface AddMemberBoxShown {
  readonly box: string;
  readonly list: string;
  readonly highlighted: number;
  readonly options: readonly Identity[];
  readonly sending: RoleSending;
  readonly edit: (text: string) => void;
  readonly add: (identity: IdentityName) => void;
}

function shownFor(
  state: MemberBoxSnapshot,
  role: RoleName,
): Pick<MemberBoxSnapshot, "highlighted" | "query" | "sending"> {
  if (state.role !== role) {
    return { highlighted: NONE, query: "", sending: IDLE };
  }
  return state;
}

function emptied(box: string): void {
  const input = globalThis.document.querySelector(`[id="${box}"]`);
  if (input instanceof HTMLInputElement) {
    input.value = "";
  }
}

function useAddMemberBox(stores: AddMemberBoxStores): AddMemberBoxShown {
  const { everyone, memberBox, members, role } = stores;
  const box = useId();
  const shown = shownFor(useSyncExternalStore(memberBox.subscribe, memberBox.snapshot), role);
  const { query } = shown;
  const options = useMemo(() => candidatesOf({ everyone, members, query }), [everyone, members, query]);
  const edit = useCallback(
    (text: string) => {
      memberBox.type(role, text);
    },
    [memberBox, role],
  );
  const add = useCallback(
    (identity: IdentityName) => {
      emptied(box);
      memberBox.add(role, identity);
    },
    [box, memberBox, role],
  );
  const clear = useCallback(() => {
    emptied(box);
    memberBox.type(role, "");
  }, [box, memberBox, role]);
  useMemberBoxKeys({ add, box, clear, keymap: stores.keymap, memberBox, options });
  return { add, box, edit, highlighted: shown.highlighted, list: useId(), options, sending: shown.sending };
}

export { useAddMemberBox };
