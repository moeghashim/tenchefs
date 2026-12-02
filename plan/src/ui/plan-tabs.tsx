import { CLOSED, PROGRESS, SERVICES } from "../selection.ts";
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
    <nav aria-label={TEXT.tabs} className="flex gap-1">
      <TabLink active={tab === "kanban"} href={CLOSED} label={TEXT.kanban} />
      <TabLink active={tab === "services"} href={SERVICES} label={TEXT.services} />
      <TabLink active={tab === "progress"} href={PROGRESS} label={TEXT.progress} />
    </nav>
  );
}
