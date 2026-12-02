import { Array as Arr, pipe } from "effect";
import { ENVIRONMENTS } from "../services.ts";
import { EnvironmentColumn } from "./environment-column.tsx";
import type { ReactNode } from "react";

export function EnvironmentGrid(): ReactNode {
  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      {pipe(
        ENVIRONMENTS,
        Arr.map((environment) => <EnvironmentColumn environment={environment} key={environment.name} />),
      )}
    </div>
  );
}
