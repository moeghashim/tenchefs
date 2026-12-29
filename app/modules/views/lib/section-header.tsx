import type { ChannelActions } from "./use-channel-menu.ts";
import { ChannelBadges } from "./channel-badges.tsx";
import { NavSection } from "../../design-system/layout.tsx";
import type { ReactNode } from "react";
import type { Section } from "../../sdk/index.ts";
import type { UnreadCounts } from "../../unread/index.ts";
import { hasUnread } from "./unread-counts.ts";
import { useCallback } from "react";
import { useSectionMenu } from "./use-section-menu.ts";

interface SectionHeaderProps {
  readonly actions: ChannelActions;
  readonly hidden: UnreadCounts;
  readonly section: Section;
}

export function SectionHeader(props: SectionHeaderProps): ReactNode {
  const { hidden, section } = props;
  const { keymap, sectionEditing } = props.actions;
  const menu = useSectionMenu({ keymap, section, sectionEditing });
  const handleToggle = useCallback(() => {
    sectionEditing.change(section.id, { collapsed: !section.collapsed });
  }, [section, sectionEditing]);
  return (
    <NavSection
      collapsed={section.collapsed}
      label={section.name}
      marked={hasUnread(hidden)}
      menu={menu}
      onToggle={handleToggle}
      section={String(section.id)}
    >
      <ChannelBadges counts={hidden} />
    </NavSection>
  );
}
