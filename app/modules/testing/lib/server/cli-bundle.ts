import { Effect } from "effect";
import { inject } from "vitest";

const cliBundle = Effect.sync(() => inject("cliBundle"));

export { cliBundle };
