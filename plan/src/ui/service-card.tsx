import { Array as Arr, pipe } from "effect";
import type { ReactNode } from "react";
import type { Service } from "../services.ts";
import { TEXT } from "./text.ts";

interface ServiceCardProps {
  readonly service: Service;
}

const LOOK = {
  code: "border-link bg-surface",
  live: "border-online bg-diff-added",
  planned: "border-dashed border-muted-foreground/60 bg-surface opacity-70",
} as const;

const STATE = { code: TEXT.stateCode, live: TEXT.stateLive, planned: TEXT.statePlanned } as const;

export function ServiceCard(props: ServiceCardProps): ReactNode {
  const { service } = props;
  return (
    <article className={`flex flex-col gap-1 rounded-md border p-3 ${LOOK[service.state]}`}>
      <header className="flex items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-semibold">{service.name}</h3>
        <span className="text-[11px] text-muted-foreground">{STATE[service.state]}</span>
      </header>
      {pipe(
        service.lines,
        Arr.map((line) => (
          <p className="text-xs text-muted-foreground" key={line}>
            {line}
          </p>
        )),
      )}
      {pipe(
        service.goesTo,
        Arr.map((target) => (
          <p className="text-xs" key={target}>
            {`→ ${target}`}
          </p>
        )),
      )}
    </article>
  );
}
