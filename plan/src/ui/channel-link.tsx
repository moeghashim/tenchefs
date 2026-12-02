import { NavLink } from "../../../app/modules/design-system/layout.tsx";
import type { ReactNode } from "react";

interface ChannelLinkProps {
  readonly href: string;
  readonly name: string;
}

export function ChannelLink(props: ChannelLinkProps): ReactNode {
  return <NavLink active={false} href={props.href} icon="channel" label={`# ${props.name}`} marked={false} />;
}
