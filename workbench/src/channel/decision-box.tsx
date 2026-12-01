import { AvatarLetter } from "./avatar-letter.tsx";
import { DecisionBody } from "./decision-body.tsx";
import { DecisionHead } from "./decision-head.tsx";
import type { ReactNode } from "react";

const TEXT = { needs: "Needs you", who: "Reviewer" } as const;

export function DecisionBox(): ReactNode {
  return (
    <section className="flex gap-4 rounded-lg border-l-4 border-mention-bar bg-mention-bg p-5">
      <AvatarLetter name={TEXT.who} />
      <div className="flex flex-col gap-2">
        <DecisionHead status={TEXT.needs} who={TEXT.who} />
        <DecisionBody />
      </div>
    </section>
  );
}
