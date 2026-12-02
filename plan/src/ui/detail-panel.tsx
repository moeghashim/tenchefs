import type { Card, IssueFacts } from "../cards.ts";
import { CLOSED } from "../selection.ts";
import type { Detail } from "../plan-view.ts";
import { DetailBody } from "./detail-body.tsx";
import type { ReactNode } from "react";
import { SidePanel } from "../../../app/modules/design-system/layout.tsx";
import { TEXT } from "./text.ts";
import { titleOf } from "./detail-title.ts";

interface DetailPanelProps {
  readonly detail: Detail;
  readonly facts: Readonly<Record<string, IssueFacts>>;
  readonly waiting: readonly Card[];
}

export function DetailPanel(props: DetailPanelProps): ReactNode {
  const { detail } = props;
  if (detail.kind === "none") {
    return null;
  }
  const titling = titleOf(props);
  return (
    <SidePanel
      closeHref={CLOSED}
      closeLabel={TEXT.close}
      detail={titling.detail}
      edge={null}
      label={titling.label}
      title={titling.title}
    >
      <DetailBody detail={detail} facts={props.facts} />
    </SidePanel>
  );
}
