import { Array as Arr, pipe } from "effect";
import type { Environment } from "../services.ts";
import type { ReactNode } from "react";
import { ServiceCard } from "./service-card.tsx";

interface EnvironmentColumnProps {
  readonly environment: Environment;
}

export function EnvironmentColumn(props: EnvironmentColumnProps): ReactNode {
  const { environment } = props;
  return (
    <section aria-label={environment.name} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-muted/40 p-2">
      <h2 className="px-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">{environment.name}</h2>
      {pipe(
        environment.services,
        Arr.map((service) => <ServiceCard key={service.name} service={service} />),
      )}
    </section>
  );
}
