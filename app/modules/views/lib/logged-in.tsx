import { LinkList, LinkRow, Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

interface LoggedInProps {
  readonly name: string;
}

export function LoggedIn(props: LoggedInProps): ReactNode {
  return (
    <LinkList label={textOf("loggedIn.next")}>
      <LinkRow href={hrefOf({ name: "inbox", selected: null })}>
        <Muted>{textOf("loggedIn.loggedInAs", { name: props.name })}</Muted>
        <span className="text-sm">{textOf("loggedIn.inbox")}</span>
      </LinkRow>
    </LinkList>
  );
}
