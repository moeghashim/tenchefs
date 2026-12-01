import { Array as Arr, pipe } from "effect";
import { useCallback, useState } from "react";
import { ChoiceButton } from "./choice-button.tsx";
import type { ReactNode } from "react";

const TEXT = {
  ask: "Step 4 has no confidence threshold. Below the threshold, Petra asks the owner. Builder cannot finish the step without this value. Which value do you want?",
  chose: (choice: string): string => `You chose ${choice}. Sample only: nothing is sent.`,
} as const;

const CHOICES: readonly string[] = ["0.90, ask more often", "0.80, ask less often"];

export function DecisionBody(): ReactNode {
  const [chosen, setChosen] = useState("");
  const handleChoose = useCallback((choice: string) => {
    setChosen(choice);
  }, []);
  return (
    <div className="flex flex-col gap-3">
      <p>{TEXT.ask}</p>
      <div className="flex flex-wrap gap-3">
        {pipe(
          CHOICES,
          Arr.map((choice) => (
            <ChoiceButton choice={choice} chosen={choice === chosen} key={choice} onChoose={handleChoose} />
          )),
        )}
      </div>
      {chosen !== "" && <p className="text-sm text-muted-foreground">{TEXT.chose(chosen)}</p>}
    </div>
  );
}
