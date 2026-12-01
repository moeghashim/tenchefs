import type { Board } from "../board.ts";
import type { BoardView } from "../board-reads.ts";
import { ChannelHeader } from "./channel-header.tsx";
import { Composer } from "./composer.tsx";
import { MessageList } from "./message-list.tsx";
import type { ReactNode } from "react";
import { SampleRequests } from "./sample-requests.tsx";

interface ChannelColumnProps {
  readonly board: Board;
  readonly channel: string;
  readonly helper: string;
  readonly view: BoardView;
}

export function ChannelColumn(props: ChannelColumnProps): ReactNode {
  const { channel, helper } = props;
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <ChannelHeader channel={channel} helper={helper} />
      <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-8 py-6">
        <MessageList channel={channel} view={props.view} />
        {helper !== "" && <SampleRequests />}
      </div>
      <Composer board={props.board} channel={channel} />
    </div>
  );
}
