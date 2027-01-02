import type { Identity, IdentityName, RoleName } from "../../sdk/index.ts";
import { useContext, useMemo } from "react";
import { LandingContext } from "../../landing/index.ts";
import { MemberRow } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { RoleMemberBox } from "../../board/index.ts";
import { memberKindOf } from "./kind-of.ts";
import { textOf } from "../../text/index.ts";
import { usePresence } from "./use-presence.ts";
import { useProfileHref } from "./profile-base.ts";

interface Removing {
  readonly editable: RoleName | null;
  readonly memberBox: RoleMemberBox;
  readonly name: IdentityName;
  readonly next: string;
  readonly watch: (target: string) => void;
}

interface Removal {
  readonly label: string;
  readonly onRemove: () => void;
}

function removalOf({ editable, memberBox, name, next, watch }: Removing): Removal | null {
  if (editable === null) {
    return null;
  }
  return {
    label: textOf("roleMemberRow.remove", { name }),
    onRemove: () => {
      memberBox.remove(editable, name, () => {
        watch(next);
      });
    },
  };
}

interface RoleMemberRowProps {
  readonly editable: RoleName | null;
  readonly memberBox: RoleMemberBox;
  readonly identity: Identity;
  readonly next: string;
  readonly tabbable: boolean;
}

export function RoleMemberRow(props: RoleMemberRowProps): ReactNode {
  const { editable, identity, memberBox, next } = props;
  const profileOf = useProfileHref();
  const { watch } = useContext(LandingContext);
  const remove = useMemo(
    () => removalOf({ editable, memberBox, name: identity.name, next, watch }),
    [editable, identity.name, memberBox, next, watch],
  );
  return (
    <MemberRow
      active={false}
      agent={identity.kind === "agent"}
      detail={memberKindOf(identity)}
      displayName={identity.displayName ?? null}
      href={profileOf(identity.name)}
      name={identity.name}
      note={null}
      presence={usePresence(identity.name)}
      remove={remove}
      tabbable={props.tabbable}
    />
  );
}
