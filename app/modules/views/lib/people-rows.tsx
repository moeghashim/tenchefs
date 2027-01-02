import { CardBody, ListArea } from "../../design-system/layout.tsx";
import type { Identity, IdentityName } from "../../sdk/index.ts";
import { Muted, Skeleton } from "../../design-system/content.tsx";
import type { Keymap } from "../../keymap/index.ts";
import { PeopleList } from "./people-list.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";
import { usePeopleKeys } from "./use-people-keys.ts";

const NONE = 0;

interface PeopleRowsProps {
  readonly keymap: Keymap;
  readonly listed: readonly Identity[];
  readonly shown: readonly Identity[];
  readonly me: IdentityName;
  readonly open: IdentityName | null;
  readonly route: Route;
}

export function PeopleRows(props: PeopleRowsProps): ReactNode {
  const { me, open, shown } = props;
  const names = useMemo(() => shown.map((identity) => identity.name), [shown]);
  const tabbable = usePeopleKeys({ keymap: props.keymap, open, shown: names });
  if (props.listed.length === NONE) {
    return (
      <CardBody>
        <Skeleton width="short" />
        <Skeleton width="long" />
      </CardBody>
    );
  }
  return (
    <ListArea label={textOf("peopleRows.area")}>
      {shown.length === NONE && (
        <CardBody>
          <Muted>{textOf("peopleRows.none")}</Muted>
        </CardBody>
      )}
      <PeopleList me={me} open={open} route={props.route} shown={shown} tabbable={tabbable} />
    </ListArea>
  );
}
