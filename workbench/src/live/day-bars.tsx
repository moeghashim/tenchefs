import { Array as Arr, Order, pipe } from "effect";
import { DayBar } from "./day-bar.tsx";
import { Frame } from "../parts/frame.tsx";
import type { ReactNode } from "react";
import { requestDays } from "../sample-system.ts";

const TEXT = { title: "Requests for each day" } as const;

const NO_COUNT = 1;

const MOST = pipe(
  requestDays,
  Arr.map((day) => day.count),
  Arr.match({ onEmpty: () => NO_COUNT, onNonEmpty: Arr.max(Order.Number) }),
);

export function DayBars(): ReactNode {
  return (
    <Frame label={TEXT.title}>
      <div className="grid h-56 grid-cols-7 gap-4">
        {pipe(
          requestDays,
          Arr.map((day) => <DayBar day={day} key={day.day} most={MOST} />),
        )}
      </div>
    </Frame>
  );
}
