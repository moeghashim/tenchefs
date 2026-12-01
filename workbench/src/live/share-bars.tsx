import { Array as Arr, pipe } from "effect";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { ShareBar } from "./share-bar.tsx";
import { requestShares } from "../sample-system.ts";

const TEXT = {
  note: 'A high "Asked the owner" share means that the panel or the confidence threshold needs work.',
  title: "What Petra did with the requests",
} as const;

export function ShareBars(): ReactNode {
  return (
    <Frame label={TEXT.title}>
      {pipe(
        requestShares,
        Arr.map((share) => <ShareBar key={share.label} share={share} />),
      )}
      <p className="text-muted-foreground">{TEXT.note}</p>
    </Frame>
  );
}
