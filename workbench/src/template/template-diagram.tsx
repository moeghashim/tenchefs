import { Array as Arr } from "effect";
import type { CompanyTemplate } from "../sample-system.ts";
import { DiagramBox } from "./diagram-box.tsx";
import { FlowNote } from "./flow-note.tsx";
import { HelperBoxes } from "./helper-boxes.tsx";
import { MasterRow } from "./master-row.tsx";
import type { ReactNode } from "react";

interface TemplateDiagramProps {
  readonly template: CompanyTemplate;
  readonly parts: readonly string[];
}

const TEXT = {
  down: "work orders go down, results go up. Bots do not talk to each other.",
  owner: "The owner",
  up: "requests and answers go down, messages and questions go up",
} as const;

export function TemplateDiagram(props: TemplateDiagramProps): ReactNode {
  const { parts, template } = props;
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] bg-size-[24px_24px] p-8">
      <div className="mx-auto w-full max-w-md">
        <DiagramBox active={Arr.contains(parts, "owner")} text={template.owner} title={TEXT.owner} />
      </div>
      <FlowNote text={TEXT.up} />
      <MasterRow parts={parts} template={template} />
      <FlowNote text={TEXT.down} />
      <HelperBoxes helpers={template.helpers} parts={parts} />
    </section>
  );
}
