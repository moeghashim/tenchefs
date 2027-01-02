import { Button } from "../../design-system/controls.tsx";
import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import type { SessionList } from "../../board/index.ts";
import { countLine } from "./sessions-words.ts";
import { textOf } from "../../text/index.ts";
import { useSyncExternalStore } from "react";

interface SessionsBarProps {
  readonly sessionList: SessionList;
}

export function SessionsBar(props: SessionsBarProps): ReactNode {
  const { sessionList } = props;
  const state = useSyncExternalStore(sessionList.subscribe, sessionList.snapshot);
  const sessions = state.sessions ?? [];
  const others = sessions.some((session) => !session.current);
  const handleOthers = sessionList.askLogOutEverywhere;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Muted>{countLine({ count: sessions.length, sort: state.sort })}</Muted>
      <Button
        disabled={!others || state.action.status === "sending"}
        onClick={handleOthers}
        tone="outlined-destructive"
      >
        {textOf("sessionsBar.others")}
      </Button>
    </div>
  );
}
