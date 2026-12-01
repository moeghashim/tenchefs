import { Array as Arr, Option, pipe } from "effect";
import type { Board } from "../board.ts";
import type { BoardView } from "../board-reads.ts";
import { ChannelColumn } from "./channel-column.tsx";
import type { ReactNode } from "react";
import { StepPanel } from "./step-panel.tsx";
import { helpers } from "../sample.ts";
import { useEffect } from "react";

interface ChannelPageProps {
  readonly board: Board;
  readonly channel: string;
  readonly view: BoardView;
}

function helperOf(channel: string): string {
  return pipe(
    helpers,
    Arr.findFirst((helper) => helper.channel === channel && helper.state !== "not-built"),
    Option.match({ onNone: () => "", onSome: (helper) => helper.name }),
  );
}

function lookOf(helper: string): string {
  if (helper === "") {
    return "grid h-dvh grid-cols-1";
  }
  return "grid h-dvh grid-cols-[minmax(0,1fr)_28rem]";
}

export function ChannelPage(props: ChannelPageProps): ReactNode {
  const { board, channel } = props;
  useEffect(() => {
    board.open(channel);
  }, [board, channel]);
  const helper = helperOf(channel);
  return (
    <div className={lookOf(helper)}>
      <ChannelColumn board={board} channel={channel} helper={helper} view={props.view} />
      {helper !== "" && <StepPanel helper={helper} />}
    </div>
  );
}
