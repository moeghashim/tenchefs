import { useCallback, useState } from "react";
import { FactsBox } from "../parts/facts-box.tsx";
import { Legend } from "../parts/legend.tsx";
import { PageHeader } from "../parts/page-header.tsx";
import type { ReactNode } from "react";
import { StateMachineView } from "./state-machine-view.tsx";
import { TabGroup } from "../parts/tab-group.tsx";
import { infrastructure } from "../sample-system.ts";

const TEXT = {
  infrastructure: "Infrastructure",
  note: "Read-only. Generated from the code. Last refresh: after the last verify run.",
  stateMachine: "State machine",
  title: "Architecture",
} as const;

const TABS: readonly string[] = [TEXT.stateMachine, TEXT.infrastructure];

export function ArchitecturePage(): ReactNode {
  const [tab, setTab] = useState<string>(TEXT.stateMachine);
  const handleChoose = useCallback((choice: string) => {
    setTab(choice);
  }, []);
  return (
    <>
      <PageHeader title={TEXT.title}>
        <p className="text-muted-foreground">{TEXT.note}</p>
      </PageHeader>
      <div className="flex flex-col gap-6 px-8 py-6">
        <TabGroup choices={TABS} chosen={tab} onChoose={handleChoose} />
        <Legend />
        {tab === TEXT.stateMachine && <StateMachineView />}
        {tab === TEXT.infrastructure && <FactsBox facts={infrastructure} label={TEXT.infrastructure} />}
      </div>
    </>
  );
}
