import { ArchitecturePage } from "./architecture/architecture-page.tsx";
import { LivePage } from "./live/live-page.tsx";
import type { Overview } from "./route.ts";
import type { ReactNode } from "react";
import { TemplatePage } from "./template/template-page.tsx";

interface OverviewPageProps {
  readonly page: Overview;
}

export function OverviewPage(props: OverviewPageProps): ReactNode {
  if (props.page === "architecture") {
    return <ArchitecturePage />;
  }
  if (props.page === "template") {
    return <TemplatePage />;
  }
  return <LivePage />;
}
