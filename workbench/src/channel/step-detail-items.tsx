import { Array as Arr } from "effect";
import { DetailItem } from "./detail-item.tsx";
import type { ReactNode } from "react";
import type { StepDetail } from "../sample.ts";

interface StepDetailItemsProps {
  readonly detail: StepDetail;
}

const TEXT = {
  buildState: "Build status",
  decides: "Who decides",
  does: "What it does",
  lastRun: "Last test run",
  logic: "Logic",
} as const;

export function StepDetailItems(props: StepDetailItemsProps): ReactNode {
  const { detail } = props;
  return (
    <>
      <DetailItem label={TEXT.does}>{detail.does}</DetailItem>
      <DetailItem label={TEXT.decides}>{detail.decides}</DetailItem>
      <DetailItem label={TEXT.logic}>
        <pre className="font-mono text-sm whitespace-pre-wrap">{Arr.join(detail.logic, "\n")}</pre>
      </DetailItem>
      <DetailItem label={TEXT.buildState}>{detail.buildState}</DetailItem>
      <DetailItem label={TEXT.lastRun}>{detail.lastRun}</DetailItem>
    </>
  );
}
