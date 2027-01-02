import type { ReactNode } from "react";
import { StatusBar } from "../../design-system/layout.tsx";
import { textOf } from "../../text/index.ts";
import { useBoardStore } from "./use-board.ts";
import { useSyncExternalStore } from "react";

export function ReconnectingView(): ReactNode {
  const store = useBoardStore();
  const link = useSyncExternalStore(store.subscribeToLink, store.link);
  return (
    <StatusBar label={textOf("reconnecting.label")} shown={link === "down"}>
      {textOf("reconnecting.reconnecting")}
    </StatusBar>
  );
}
