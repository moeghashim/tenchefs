import { AsideNote } from "../parts/aside-note.tsx";
import type { Helper } from "../sample.ts";
import { PageHeader } from "../parts/page-header.tsx";
import type { ReactNode } from "react";
import { Tag } from "../parts/tag.tsx";

interface HelperHeaderProps {
  readonly helper: Helper;
  readonly role: string;
}

const TEXT = {
  readOnly: "Read-only. Generated from the code.",
  steps: (built: number, total: number): string => `${built} of ${total} steps built`,
} as const;

export function HelperHeader(props: HelperHeaderProps): ReactNode {
  const { helper } = props;
  return (
    <PageHeader title={helper.name}>
      <Tag text={props.role} />
      <span className="text-muted-foreground">{TEXT.steps(helper.built, helper.total)}</span>
      <AsideNote text={TEXT.readOnly} />
    </PageHeader>
  );
}
