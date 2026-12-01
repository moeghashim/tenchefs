import { petraInputs, petraOutputs } from "../sample.ts";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { TextList } from "../parts/text-list.tsx";

const TEXT = { in: "What goes in", out: "What comes out" } as const;

export function InOut(): ReactNode {
  return (
    <Frame label={TEXT.in}>
      <TextList items={petraInputs} />
      <h2 className="pt-2 text-sm text-muted-foreground">{TEXT.out}</h2>
      <TextList items={petraOutputs} />
    </Frame>
  );
}
