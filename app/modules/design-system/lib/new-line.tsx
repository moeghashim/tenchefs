import type { ReactNode } from "react";
import { textOf } from "../../text/index.ts";

export function NewLine(): ReactNode {
  return (
    <div className="my-1 flex items-center px-5">
      <hr aria-label={textOf("newLine.label")} className="h-px flex-1 border-0 bg-unread" />
      <span
        aria-hidden="true"
        className="ml-2 rounded-sm bg-unread px-1.5 py-px text-[10px] font-bold tracking-wide text-white uppercase"
      >
        {textOf("newLine.shown")}
      </span>
    </div>
  );
}
