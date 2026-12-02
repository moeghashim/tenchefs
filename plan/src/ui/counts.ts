import { Array as Arr, pipe } from "effect";
import type { Requirement } from "../prd.ts";

interface Count {
  readonly built: number;
  readonly total: number;
  readonly share: number;
  readonly any: boolean;
}

const WHOLE = 100;

function isBuilt(requirement: Requirement): boolean {
  return requirement.built;
}

function counted(requirements: readonly Requirement[]): Count {
  const built = pipe(requirements, Arr.filter(isBuilt)).length;
  const total = requirements.length;
  const any = pipe(requirements, Arr.some(isBuilt));
  if (Arr.isReadonlyArrayEmpty(requirements)) {
    return { any, built, share: 0, total };
  }
  return { any, built, share: Math.round((WHOLE * built) / total), total };
}

export type { Count };
export { counted };
