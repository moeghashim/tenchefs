import type { ReactNode } from "react";

interface WalkButtonsProps {
  readonly atStart: boolean;
  readonly atEnd: boolean;
  readonly onBack: () => void;
  readonly onNext: () => void;
}

const TEXT = { back: "Back", next: "Next step" } as const;

export function WalkButtons(props: WalkButtonsProps): ReactNode {
  return (
    <div className="ml-auto flex gap-3">
      <button
        className="rounded-lg border border-border px-5 py-3 font-medium hover:bg-accent disabled:opacity-40"
        disabled={props.atStart}
        onClick={props.onBack}
        type="button"
      >
        {TEXT.back}
      </button>
      <button
        className="rounded-lg bg-foreground px-5 py-3 font-medium text-background disabled:opacity-40"
        disabled={props.atEnd}
        onClick={props.onNext}
        type="button"
      >
        {TEXT.next}
      </button>
    </div>
  );
}
