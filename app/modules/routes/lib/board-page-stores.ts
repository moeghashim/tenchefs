import type {
  ApprovalCode,
  BoardStore,
  ChannelCreation,
  RoleEditing,
  ScheduleList,
  Scheduling,
  SectionEditing,
  SessionList,
} from "../../board/index.ts";
import { browserClock, browserTimeZone } from "../../format/index.ts";
import {
  createApprovalCode,
  createChannelCreation,
  createRoleEditing,
  createScheduleList,
  createScheduling,
  createSectionEditing,
  createSessionList,
} from "../../board/index.ts";

const PREVIEW_PAUSE_MS = 200;

interface BoardPageStores {
  readonly approvalCode: ApprovalCode;
  readonly channelCreation: ChannelCreation;
  readonly roleEditing: RoleEditing;
  readonly scheduleList: ScheduleList;
  readonly scheduling: Scheduling;
  readonly sectionEditing: SectionEditing;
  readonly sessionList: SessionList;
}

function boardPageStores(store: BoardStore): BoardPageStores {
  return {
    approvalCode: createApprovalCode(),
    channelCreation: createChannelCreation({ createChannel: store.calls.createChannel }),
    roleEditing: createRoleEditing(store.roleCalls),
    scheduleList: createScheduleList({ change: store.calls.changeScheduledMessage }),
    scheduling: createScheduling({
      clock: browserClock,
      create: store.calls.createScheduledMessage,
      edit: store.calls.editScheduledMessage,
      pause: PREVIEW_PAUSE_MS,
      preview: store.calls.previewScheduledMessage,
      timeZone: browserTimeZone(),
    }),
    sectionEditing: createSectionEditing(store.sectionCalls),
    sessionList: createSessionList(store.calls),
  };
}

export { boardPageStores };
