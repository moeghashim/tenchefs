import { Array as Arr } from "effect";
import type { CompanyTemplate } from "../sample-system.ts";
import { DiagramBox } from "./diagram-box.tsx";
import { PanelLines } from "./panel-lines.tsx";
import type { ReactNode } from "react";
import { helperHref } from "../route.ts";

interface MasterRowProps {
  readonly template: CompanyTemplate;
  readonly parts: readonly string[];
}

const TEXT = { home: "Open her home", master: "Petra · master", panel: "Control panel · v3" } as const;

export function MasterRow(props: MasterRowProps): ReactNode {
  const { parts, template } = props;
  return (
    <div className="mx-auto grid w-full max-w-4xl grid-cols-2 gap-4">
      <DiagramBox active={Arr.contains(parts, "master")} text={template.master} title={TEXT.master}>
        <a className="underline" href={helperHref("petra")}>
          {TEXT.home}
        </a>
      </DiagramBox>
      <DiagramBox active={Arr.contains(parts, "panel")} title={TEXT.panel}>
        <PanelLines lines={template.panel} />
      </DiagramBox>
    </div>
  );
}
