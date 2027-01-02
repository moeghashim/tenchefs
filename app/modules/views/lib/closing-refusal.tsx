import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useClosingRefusal } from "./use-board.ts";

const FAILED = { close: "closingRefusal.close", reopen: "closingRefusal.reopen" } as const;

export function ClosingRefusal(): ReactNode {
  const refusal = useClosingRefusal();
  if (refusal === null) {
    return null;
  }
  return <Alert>{textOf(FAILED[refusal.action], { code: refusal.code, message: refusal.message })}</Alert>;
}
