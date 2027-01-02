import type { Composer } from "../../composer/index.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import { ProfileBody } from "./profile-body.tsx";
import type { ReactNode } from "react";
import { SidePanel } from "../../design-system/layout.tsx";
import { textOf } from "../../text/index.ts";
import { useProfileClose } from "./use-profile-close.ts";
import { useProfileKeys } from "./use-profile-keys.ts";

interface ProfileProps {
  readonly closeHref: string;
  readonly composer: Composer;
  readonly keymap: Keymap;
  readonly me: IdentityName;
  readonly name: IdentityName;
}

export function ProfileView(props: ProfileProps): ReactNode {
  useProfileKeys(props);
  const handleClose = useProfileClose();

  return (
    <SidePanel
      closeHref={props.closeHref}
      closeLabel={textOf("profile.close")}
      detail={props.name}
      edge={null}
      label={textOf("regions.profile")}
      onClose={handleClose}
    >
      <ProfileBody composer={props.composer} me={props.me} name={props.name} />
    </SidePanel>
  );
}
