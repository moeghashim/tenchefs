import type { MessagesSection } from "./messages.ts";
import type { ReactionsSection } from "./reactions.ts";
import type { ThreadFollowersSection } from "./thread-followers.ts";

export type MessageSections = MessagesSection & ReactionsSection & ThreadFollowersSection;

export type { ScheduleMarking, ScheduledMessagesSection } from "./scheduled-messages.ts";
export type { RolesSection } from "./roles.ts";
export type { SidebarSectionsSection } from "./sidebar-sections.ts";
