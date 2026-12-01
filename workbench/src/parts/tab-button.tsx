import type { ReactNode } from "react";
import { useCallback } from "react";

interface TabButtonProps {
  readonly choice: string;
  readonly chosen: boolean;
  readonly onChoose: (choice: string) => void;
}

function lookOf(chosen: boolean): string {
  if (chosen) {
    return "rounded-lg bg-foreground px-5 py-2 font-medium text-background";
  }
  return "rounded-lg border border-border px-5 py-2 font-medium hover:bg-accent";
}

export function TabButton(props: TabButtonProps): ReactNode {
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
