import { Alert } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";
import { useReactionRefusal } from "./use-reactions.ts";

export function ReactionRefusal(): ReactNode {
  const refusal = useReactionRefusal();
  if (refusal === null) {
    return null;
  }
  return (
    <Alert>
      {textOf("reactionRefusal.couldntReactToTheMessage", { code: refusal.code, message: refusal.message })}
    </Alert>
  );
}
