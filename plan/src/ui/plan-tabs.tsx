import { CLOSED, DASHBOARDS, PROGRESS, SERVICES } from "../selection.ts";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";
import type { Tab } from "../selection.ts";
import { TabLink } from "./tab-link.tsx";

interface PlanTabsProps {
  readonly tab: Tab;
}

export function PlanTabs(props: PlanTabsProps): ReactNode {
  const { tab } = props;
  return (
    <nav aria-label={TEXT.tabs} className="flex max-w-[82vw] gap-1 overflow-x-auto">
      <TabLink active={tab === "kanban"} href={CLOSED} label={TEXT.kanban} />
      <TabLink active={tab === "services"} href={SERVICES} label={TEXT.services} />
      <TabLink active={tab === "progress"} href={PROGRESS} label={TEXT.progress} />
      <TabLink active={tab === "dashboards"} href={DASHBOARDS} label={TEXT.dashboards} />
    </nav>
  );
}
