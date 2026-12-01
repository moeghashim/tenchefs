import { useCallback, useState } from "react";
import { BlockRow } from "./block-row.tsx";
import type { ReactNode } from "react";
import { RulesBox } from "./rules-box.tsx";
import { StatesBox } from "./states-box.tsx";
import { TransitionsBox } from "./transitions-box.tsx";

export function StateMachineView(): ReactNode {
  const [chosen, setChosen] = useState("");
  const handleChoose = useCallback((name: string) => {
    setChosen((was) => {
      if (was === name) {
        return "";
      }
      return name;
    });
  }, []);
  return (
    <>
      <BlockRow />
      <StatesBox chosen={chosen} onChoose={handleChoose} />
      <RulesBox />
      <TransitionsBox chosen={chosen} />
    </>
  );
}
