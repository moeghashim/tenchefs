import type { Company } from "../sample-system.ts";
import { DetailItem } from "../channel/detail-item.tsx";
import type { ReactNode } from "react";

interface CompanyDetailProps {
  readonly company: Company;
}

const TEXT = {
  attention: "What needs attention",
  bots: "Bots used",
  botsValue: "Petra, Machu",
  cost: "Cost in this period",
  costValue: "[COST]",
  failed: (count: number): string => `${count} failed runs. Open #machu to see why.`,
  fine: "Nothing. This company runs well.",
  goal: "Goal 1 status",
  goalValue: "On track",
  panel: "Panel version",
  panelValue: "v6",
  waits: (count: number): string => `${count} requests wait for the owner.`,
} as const;

const NONE = 0;

function attentionOf(company: Company): string {
  if (company.failed > NONE) {
    return TEXT.failed(company.failed);
  }
  if (company.waits > NONE) {
    return TEXT.waits(company.waits);
  }
  return TEXT.fine;
}

export function CompanyDetail(props: CompanyDetailProps): ReactNode {
  const { company } = props;
  return (
    <section className="grid grid-cols-[repeat(auto-fit,minmax(12rem,1fr))] gap-4 rounded-lg border border-border bg-card p-5">
      <h2 className="col-span-full font-semibold">{`${company.name} · ${company.template}`}</h2>
      <DetailItem label={TEXT.panel}>{TEXT.panelValue}</DetailItem>
      <DetailItem label={TEXT.goal}>{TEXT.goalValue}</DetailItem>
      <DetailItem label={TEXT.bots}>{TEXT.botsValue}</DetailItem>
      <DetailItem label={TEXT.cost}>{TEXT.costValue}</DetailItem>
      <div className="col-span-full">
        <DetailItem label={TEXT.attention}>{attentionOf(company)}</DetailItem>
      </div>
    </section>
  );
}
