import { Array as Arr, pipe } from "effect";
import { NavHeading, NavLink, NavList } from "../../../app/modules/design-system/layout.tsx";
import { boardHref, channelHref } from "./board-href.ts";
import { CLOSED } from "../selection.ts";
import { ChannelLink } from "./channel-link.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

interface PlanNavProps {
  readonly channels: readonly string[];
}

const INBOX = boardHref("inbox");

const PEOPLE = boardHref("people");

const HERE = CLOSED;

export function PlanNav(props: PlanNavProps): ReactNode {
  return (
    <>
      <NavList label={TEXT.views}>
        <NavLink active={false} href={INBOX} icon="inbox" label={TEXT.inbox} marked={false} />
        <NavLink active={false} href={PEOPLE} icon="people" label={TEXT.people} marked={false} />
        <NavLink active href={HERE} icon="plan" label={TEXT.plan} marked={false} />
      </NavList>
      <NavHeading label={TEXT.channels} />
      <NavList label={TEXT.channels}>
        {pipe(
          props.channels,
          Arr.map((name) => <ChannelLink href={channelHref(name)} key={name} name={name} />),
        )}
      </NavList>
    </>
  );
}
