import type {
  AgentJoinApprovals,
  ApprovalCode,
  BoardStore,
  ChannelCreation,
  LoginApprovals,
  RoleEditing,
  ScheduleList,
  Scheduling,
  SectionEditing,
  Session,
  SessionList,
} from "../../board/index.ts";
import type { DisplayToggles, LanguageStore, Layout } from "../../layout/index.ts";
import type { Reading, Unread } from "../../unread/index.ts";
import type { Composer } from "../../composer/index.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { Search } from "../../search/web.ts";

interface Stores {
  readonly agentJoinApprovals: AgentJoinApprovals;
  readonly approvalCode: ApprovalCode;
  readonly boardStore: BoardStore;
  readonly channelCreation: ChannelCreation;
  readonly composer: Composer;
  readonly displayToggles: DisplayToggles;
  readonly keymap: Keymap;
  readonly language: LanguageStore;
  readonly layout: Layout;
  readonly loginApprovals: LoginApprovals;
  readonly reading: Reading;
  readonly roleEditing: RoleEditing;
  readonly scheduleList: ScheduleList;
  readonly scheduling: Scheduling;
  readonly search: Search;
  readonly sectionEditing: SectionEditing;
  readonly session: Session;
  readonly sessionList: SessionList;
  readonly unread: Unread;
}

export type { Stores };
