import type { Refusal } from "../../sdk/index.ts";
import { refusalOf } from "../../sdk/index.ts";

type RoleSending =
  | { readonly status: "idle" }
  | { readonly status: "sending" }
  | (Refusal & { readonly status: "failed" });

const IDLE: RoleSending = { status: "idle" };
const SENDING: RoleSending = { status: "sending" };

function failed(error: unknown): RoleSending {
  return { ...refusalOf(error), status: "failed" };
}

interface Queued {
  readonly previous: Promise<void>;
  readonly step: () => Promise<void>;
}

async function after({ previous, step }: Queued): Promise<void> {
  await previous;
  await step();
}

export type { RoleSending };
export { IDLE, SENDING, after, failed };
