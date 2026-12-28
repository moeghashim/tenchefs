import type { RoleCalls } from "./role-calls.ts";
import type { RoleDialogs } from "./role-dialogs.ts";
import type { RoleMemberBox } from "./role-member-box.ts";
import { createRoleDialogs } from "./role-dialogs.ts";
import { createRoleMemberBox } from "./role-member-box.ts";

interface RoleEditing {
  readonly dialogs: RoleDialogs;
  readonly memberBox: RoleMemberBox;
}

function createRoleEditing(calls: RoleCalls): RoleEditing {
  return { dialogs: createRoleDialogs(calls), memberBox: createRoleMemberBox(calls) };
}

export type { RoleDialog, RoleDialogs } from "./role-dialogs.ts";
export type { MemberBoxSnapshot, RoleMemberBox } from "./role-member-box.ts";
export type { RoleSending } from "./role-sending.ts";
export type { RoleEditing };
export { createRoleEditing };
export {
  type SectionDialog,
  type SectionEditing,
  type SectionEditingSnapshot,
  createSectionEditing,
} from "./section-editing.ts";
