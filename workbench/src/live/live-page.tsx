import { useCallback, useState } from "react";
import { LiveBody } from "./live-body.tsx";
import { PageHeader } from "../parts/page-header.tsx";
import type { ReactNode } from "react";
import { SampleNote } from "./sample-note.tsx";
import { TabGroup } from "../parts/tab-group.tsx";

const TEXT = { month: "Last 30 days", title: "Live system", week: "Last 7 days" } as const;

const PERIODS: readonly string[] = [TEXT.week, TEXT.month];

export function LivePage(): ReactNode {
  const [period, setPeriod] = useState<string>(TEXT.week);
  const handleChoose = useCallback((choice: string) => {
    setPeriod(choice);
  }, []);
  return (
    <>
      <PageHeader title={TEXT.title}>
        <TabGroup choices={PERIODS} chosen={period} onChoose={handleChoose} />
        <SampleNote />
      </PageHeader>
      <LiveBody />
    </>
  );
}
