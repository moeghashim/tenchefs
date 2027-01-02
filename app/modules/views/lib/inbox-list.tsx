import type { ComponentProps, ReactNode } from "react";
import type { InboxRow, Unread, UnreadState } from "../../unread/index.ts";
import { useCallback, useMemo } from "react";
import { InboxFeed } from "./inbox-feed.tsx";
import { InboxHeader } from "./inbox-header.tsx";
import type { InboxRows } from "./use-inbox-rows.ts";
import type { InboxSelection } from "../../paths/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import { ListPane } from "../../design-system/layout.tsx";
import { textOf } from "../../text/index.ts";
import { useBoardStore } from "./use-board.ts";

interface InboxListProps {
  readonly unread: Unread;
  readonly keymap: Keymap;
  readonly state: UnreadState;
  readonly rows: InboxRows;
  readonly me: string;
  readonly selected: InboxSelection | null;
  readonly notices: ComponentProps<typeof InboxFeed>["notices"];
}

export function InboxList(props: InboxListProps): ReactNode {
  const { me, rows, selected, state: unread } = props;
  const { ack } = useBoardStore().calls;
  const { markUnread, readInPlace } = props.unread;
  const { shortcutOf } = props.keymap;
  const markRead = useCallback(
    (row: InboxRow) => {
      readInPlace.keep(row);
      ack(row.latest.message.id);
    },
    [ack, readInPlace],
  );
  const actions = useMemo(() => ({ markRead, markUnread, shortcutOf }), [markRead, markUnread, shortcutOf]);
  return (
    <ListPane hiddenWhenNarrow={selected !== null}>
      <InboxHeader state={unread} title={textOf("inboxList.title")} unread={props.unread} />
      <InboxFeed
        actions={actions}
        label={textOf("inboxList.title")}
        me={me}
        notices={props.notices}
        rows={rows}
        selected={selected}
        state={unread}
        unread={props.unread}
      />
    </ListPane>
  );
}
