import { useCallback, useState } from "react";
import { BoxTitle } from "./box-title.tsx";
import type { ReactNode } from "react";
import { SignRow } from "./sign-row.tsx";

const TEXT = {
  builder: "You, with the Builder agent",
  builtBy: "Built by",
  notPicked: "Not picked",
  pick: "Demo: the team picks a reviewer",
  picked: "Reviewer agent",
  reviewedBy: "Reviewed by",
  rule: "The team picks a second person by hand for each change. The builder cannot review or merge this change.",
  title: "Pull request for step 4: two people sign",
  waits: "waits for a reviewer",
  waitsSign: "waits for a signature",
} as const;

function statusOf(picked: boolean): string {
  if (picked) {
    return TEXT.waitsSign;
  }
  return TEXT.waits;
}

function reviewerOf(picked: boolean): string {
  if (picked) {
    return TEXT.picked;
  }
  return TEXT.notPicked;
}

export function ReviewBox(): ReactNode {
  const [picked, setPicked] = useState(false);
  const handlePick = useCallback(() => {
    setPicked(true);
  }, []);
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
      <BoxTitle status={statusOf(picked)} title={TEXT.title} />
      <SignRow label={TEXT.builtBy} signed who={TEXT.builder} />
      <SignRow label={TEXT.reviewedBy} signed={false} who={reviewerOf(picked)} />
      <p className="text-sm text-muted-foreground">{TEXT.rule}</p>
      <button
        className="self-start rounded-lg border border-border px-5 py-3 font-medium hover:bg-accent disabled:opacity-50"
        disabled={picked}
        onClick={handlePick}
        type="button"
      >
        {TEXT.pick}
      </button>
    </section>
  );
}
