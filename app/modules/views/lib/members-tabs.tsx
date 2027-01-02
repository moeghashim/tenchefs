import type { MembersTab } from "./members-tab.ts";
import { PageTabs } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import { hrefOf } from "../../paths/index.ts";
import { textOf } from "../../text/index.ts";
import { useMemo } from "react";

const LABELS = { agents: "membersTabs.agents", people: "membersTabs.people", roles: "membersTabs.roles" } as const;

const TABS = ["people", "agents", "roles"] as const;

interface MembersTabsProps {
  readonly tab: MembersTab;
}

export function MembersTabs(props: MembersTabsProps): ReactNode {
  const { tab } = props;
  const tabs = useMemo(
    () => TABS.map((each) => ({ current: each === tab, href: hrefOf({ name: each }), label: textOf(LABELS[each]) })),
    [tab],
  );
  return <PageTabs label={textOf("membersTabs.label")} tabs={tabs} />;
}
