import { Array as Arr, Option, pipe } from "effect";
import { useCallback, useState } from "react";
import { AsideNote } from "../parts/aside-note.tsx";
import { PageHeader } from "../parts/page-header.tsx";
import type { ReactNode } from "react";
import { TabGroup } from "../parts/tab-group.tsx";
import { TemplateBody } from "./template-body.tsx";
import { templates } from "../sample-system.ts";

const TEXT = { how: "How the bots of one company work together", title: "Company template" } as const;

const NAMES: readonly string[] = pipe(
  templates,
  Arr.map((template) => template.name),
);

export function TemplatePage(): ReactNode {
  const [name, setName] = useState("Restaurant");
  const handleChoose = useCallback((choice: string) => {
    setName(choice);
  }, []);
  const template = pipe(
    templates,
    Arr.findFirst((found) => found.name === name),
  );
  return (
    <>
      <PageHeader title={TEXT.title}>
        <TabGroup choices={NAMES} chosen={name} onChoose={handleChoose} />
        <AsideNote text={TEXT.how} />
      </PageHeader>
      {Option.isSome(template) && <TemplateBody key={name} template={template.value} />}
    </>
  );
}
