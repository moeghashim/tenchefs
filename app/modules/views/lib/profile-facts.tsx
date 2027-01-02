import { DateText, Muted } from "../../design-system/content.tsx";
import type { Identity } from "../../sdk/index.ts";
import type { ReactNode } from "react";
import { kindOf } from "./kind-of.ts";
import { textWith } from "../../text/index.ts";
import { usePresenceDetail } from "./use-presence.ts";

interface ProfileFactsProps {
  readonly identity: Identity;
}

export function ProfileFacts(props: ProfileFactsProps): ReactNode {
  const { identity } = props;
  const presence = usePresenceDetail(identity.name);
  return (
    <>
      <Muted>{kindOf(identity)}</Muted>
      {presence !== null && <Muted>{presence}</Muted>}
      <Muted>{textWith("profileFacts.joinedOn", { date: <DateText time={identity.createdAt} /> })}</Muted>
    </>
  );
}
