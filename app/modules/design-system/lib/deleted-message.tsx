import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function DeletedMessage(): ReactNode {
  return (
    <p className="px-5 py-1.5 text-sm text-muted-foreground italic" data-deleted-message>
      {textOf("deletedMessage.text")}
    </p>
  );
}
