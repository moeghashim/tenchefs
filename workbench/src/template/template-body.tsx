import { Array as Arr, Option, pipe } from "effect";
import type { CompanyTemplate, WalkStep } from "../sample-system.ts";
import { useCallback, useState } from "react";
import { FactsBox } from "../parts/facts-box.tsx";
import type { ReactNode } from "react";
import { RequestWalk } from "./request-walk.tsx";
import { TemplateDiagram } from "./template-diagram.tsx";
import { walkAfterFirst } from "../sample-system.ts";

interface TemplateBodyProps {
  readonly template: CompanyTemplate;
}

const TEXT = { first: "Owner to Petra", sets: "What this template sets for a new company" } as const;

const FIRST = 0;

const ONE = 1;

function walkOf(template: CompanyTemplate): readonly [WalkStep, ...WalkStep[]] {
  return [{ parts: ["owner", "master"], route: TEXT.first, text: template.firstStep }, ...walkAfterFirst];
}

export function TemplateBody(props: TemplateBodyProps): ReactNode {
  const { template } = props;
  const walk = walkOf(template);
  const [index, setIndex] = useState(FIRST);
  const handleBack = useCallback(() => {
    setIndex((was) => Math.max(FIRST, was - ONE));
  }, []);
  const handleNext = useCallback(() => {
    setIndex((was) => Math.min(walk.length - ONE, was + ONE));
  }, [walk.length]);
  const step = pipe(
    Arr.get(walk, index),
    Option.getOrElse(() => walk[FIRST]),
  );
  return (
    <div className="flex flex-col gap-6 px-8 py-6">
      <TemplateDiagram parts={step.parts} template={template} />
      <RequestWalk number={index + ONE} onBack={handleBack} onNext={handleNext} step={step} total={walk.length} />
      <FactsBox facts={template.sets} label={TEXT.sets} />
    </div>
  );
}
