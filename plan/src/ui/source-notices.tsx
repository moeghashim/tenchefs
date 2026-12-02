import { Notice } from "../../../app/modules/design-system/content.tsx";
import type { ReactNode } from "react";
import type { Source } from "../plan-view.ts";
import { TEXT } from "./text.ts";

interface SourceNoticesProps {
  readonly github: Source;
  readonly board: Source;
}

export function SourceNotices(props: SourceNoticesProps): ReactNode {
  return (
    <>
      {props.github === "failed" && <Notice>{TEXT.githubFailed}</Notice>}
      {props.board === "failed" && <Notice>{TEXT.boardFailed}</Notice>}
    </>
  );
}
