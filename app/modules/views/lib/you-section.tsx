import type { Identity, IdentityName } from "../../sdk/index.ts";
import { AvatarChoiceField } from "./avatar-choice-field.tsx";
import type { Composer } from "../../composer/index.ts";
import { DisplayNameField } from "./display-name-field.tsx";
import { OwnLoginLink } from "./own-login-link.tsx";
import type { ReactNode } from "react";
import { identityList } from "../../board/index.ts";
import { ownLoginLinkBy } from "./profile-rights.ts";
import { textOf } from "../../text/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSyncExternalStore } from "react";

interface YouSectionProps {
  readonly composer: Composer;
  readonly me: IdentityName;
}

function mineIn(listed: readonly Identity[], me: IdentityName): Identity | null {
  return listed.find((identity) => identity.name === me) ?? null;
}

function savedNameOf(mine: Identity | null): string | null {
  if (mine === null) {
    return null;
  }
  return mine.displayName ?? null;
}

export function YouSection(props: YouSectionProps): ReactNode {
  const { composer, me } = props;
  const store = useBoardStore();
  const listed = useSyncExternalStore(store.subscribeShowing("identities"), () => identityList(store.snapshot()));
  const mine = mineIn(listed, me);
  return (
    <>
      <DisplayNameField
        draft={composer.displayName(me)}
        field={textOf("youSection.own")}
        label={textOf("youSection.own")}
        saved={savedNameOf(mine)}
      />
      <AvatarChoiceField agent={false} choice={composer.avatar(me)} />
      {mine !== null && ownLoginLinkBy({ identity: mine, me }) && (
        <OwnLoginLink actions={composer.identities.actions(me)} name={me} />
      )}
    </>
  );
}
