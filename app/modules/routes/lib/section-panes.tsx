import { PlanPanes } from "../../../../plan/src/ui/plan-panes.tsx";
import type { ReactNode } from "react";
import type { Route } from "../../paths/index.ts";
import { SchedulesPanes } from "./schedules-panes.tsx";
import type { Stores } from "./stores.ts";

type SectionRoute = Extract<Route, { readonly name: "plan" | "schedules" }>;

interface SectionPanesProps {
  readonly route: SectionRoute;
  readonly stores: Stores;
}

export function SectionPanes(props: SectionPanesProps): ReactNode {
  const { route } = props;
  if (route.name === "plan") {
    return <PlanPanes route={route} store={props.stores.boardStore} />;
  }
  return <SchedulesPanes route={route} stores={props.stores} />;
}

export type { SectionRoute };
