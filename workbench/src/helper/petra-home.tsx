import { petraSkills, petraTools, petraWhere } from "../sample.ts";
import { DecidersBox } from "./deciders-box.tsx";
import { FactsBox } from "../parts/facts-box.tsx";
import { HelperRules } from "./helper-rules.tsx";
import { InOut } from "./in-out.tsx";
import { LoopBox } from "./loop-box.tsx";
import { PartsBox } from "./parts-box.tsx";
import type { ReactNode } from "react";
import { SignedBox } from "./signed-box.tsx";
import { WhatItIs } from "./what-it-is.tsx";

const TEXT = {
  skills: "Skills: how it does a type of task",
  tools: "Tools: one call to something outside the bot",
  where: "Where it is",
} as const;

export function PetraHome(): ReactNode {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] items-start gap-6 px-8 py-6">
      <WhatItIs />
      <InOut />
      <LoopBox />
      <PartsBox label={TEXT.skills} parts={petraSkills} />
      <PartsBox label={TEXT.tools} parts={petraTools} />
      <DecidersBox />
      <HelperRules />
      <FactsBox facts={petraWhere} label={TEXT.where} mono />
      <SignedBox />
    </div>
  );
}
