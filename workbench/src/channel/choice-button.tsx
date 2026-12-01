import type { ReactNode } from "react";
import { useCallback } from "react";

interface ChoiceButtonProps {
  readonly choice: string;
  readonly chosen: boolean;
  readonly onChoose: (choice: string) => void;
}

function lookOf(chosen: boolean): string {
  if (chosen) {
    return "rounded-lg bg-foreground px-6 py-2 font-medium text-background";
  }
  return "rounded-lg border border-border bg-background px-6 py-2 font-medium hover:bg-accent";
}

export function ChoiceButton(props: ChoiceButtonProps): ReactNode {
  const { choice, onChoose } = props;
  const handleClick = useCallback(() => {
    onChoose(choice);
  }, [choice, onChoose]);
  return (
    <button aria-pressed={props.chosen} className={lookOf(props.chosen)} onClick={handleClick} type="button">
      {choice}
    </button>
  );
}
