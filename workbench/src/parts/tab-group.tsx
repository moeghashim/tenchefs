import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import { TabButton } from "./tab-button.tsx";

interface TabGroupProps {
  readonly choices: readonly string[];
  readonly chosen: string;
  readonly onChoose: (choice: string) => void;
}

export function TabGroup(props: TabGroupProps): ReactNode {
  return (
    <div className="flex gap-3">
      {pipe(
        props.choices,
        Arr.map((choice) => (
          <TabButton choice={choice} chosen={choice === props.chosen} key={choice} onChoose={props.onChoose} />
        )),
      )}
    </div>
  );
}
