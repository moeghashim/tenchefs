import type { ReactNode } from "react";
import { ShownShortlink } from "./shown-shortlink.tsx";
import { locationOf } from "../../paths/index.ts";

interface MarkdownShortlinkProps {
  readonly children?: ReactNode | undefined;
  readonly href?: string | undefined;
}

export function MarkdownShortlink(props: MarkdownShortlinkProps): ReactNode {
  const { route } = locationOf(props.href ?? "");
  if (route.name !== "thread") {
    return props.children;
  }
  return <ShownShortlink channel={route.channel} thread={route.thread} />;
}
