import type { Board } from "./board.ts";
import type { BoardView } from "./board-reads.ts";
import { ChannelPage } from "./channel/channel-page.tsx";
import { HelperPage } from "./helper/helper-page.tsx";
import { OverviewPage } from "./overview-page.tsx";
import type { ReactNode } from "react";
import type { Route } from "./route.ts";
import { SignedOut } from "./signed-out.tsx";

interface PageForProps {
  readonly board: Board;
  readonly route: Route;
  readonly view: BoardView;
}

export function PageFor(props: PageForProps): ReactNode {
  const { board, route, view } = props;
  if (view.state === "signed-out") {
    return <SignedOut />;
  }
  if (route.page === "channel") {
    return <ChannelPage board={board} channel={route.channel} view={view} />;
  }
  if (route.page === "helper") {
    return <HelperPage name={route.name} />;
  }
  return <OverviewPage page={route.page} />;
}
