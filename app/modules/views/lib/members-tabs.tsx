import type { MembersTab } from "./members-tab.ts";
import { PageTabs } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { useMemo } from "react";

const TEXT = { agents: "Agents", label: "Members", people: "People", roles: "Roles" } as const;

const TABS = ["people", "agents", "roles"] as const;

interface MembersTabsProps {
  readonly tab: MembersTab;
}

export function MembersTabs(props: MembersTabsProps): ReactNode {
  const { tab } = props;
  const tabs = useMemo(
    () => TABS.map((each) => ({ current: each === tab, href: hrefOf({ name: each }), label: TEXT[each] })),
    [tab],
  );
  return <PageTabs label={TEXT.label} tabs={tabs} />;
}
