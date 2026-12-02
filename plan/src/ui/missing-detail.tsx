import { DetailScroll } from "./detail-scroll.tsx";
import { Muted } from "../../../app/modules/design-system/content.tsx";
import type { ReactNode } from "react";
import { TEXT } from "./text.ts";

export function MissingDetail(): ReactNode {
  return (
    <DetailScroll>
      <Muted>{TEXT.notFound}</Muted>
    </DetailScroll>
  );
}
