import { Array as Arr, pipe } from "effect";
import { DiagramBox } from "./diagram-box.tsx";
import type { ReactNode } from "react";
import type { TemplateBox } from "../sample-system.ts";

interface HelperBoxesProps {
  readonly helpers: readonly TemplateBox[];
  readonly parts: readonly string[];
}

export function HelperBoxes(props: HelperBoxesProps): ReactNode {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-4">
      {pipe(
        props.helpers,
        Arr.map((helper, index) => (
          <DiagramBox
            active={Arr.contains(props.parts, `helper-${index}`)}
            key={helper.name}
            text={helper.text}
            note={helper.note}
            state={helper.state}
            title={helper.name}
          />
        )),
      )}
    </div>
  );
}
