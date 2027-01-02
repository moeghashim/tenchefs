import { CardBody, ConversationPanel } from "../../design-system/layout.tsx";
import { Muted } from "../../design-system/content.tsx";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";

export function ConversationMissing(): ReactNode {
  return (
    <ConversationPanel
      backHref={hrefOf({ name: "inbox", selected: null })}
      backLabel={textOf("conversationBack.back")}
      detail=""
      edge={null}
      label={textOf("regions.conversation")}
      message={null}
      open={null}
    >
      <CardBody>
        <Muted>{textOf("conversationMissing.nothing")}</Muted>
      </CardBody>
    </ConversationPanel>
  );
}
