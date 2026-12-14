import type { Identity, IdentityName, Role, RoleName } from "../../sdk/index.ts";
import { isRoleName, reservedRoleName } from "../../roles/index.ts";
import type { RoleRowMember } from "../../design-system/content.tsx";
import { counted } from "./counted.ts";
import { hrefOf } from "../../paths/index.ts";
import { myAgentsOf } from "./members-tab.ts";

const FIRST = 0;
const FACES = 5;

const TEXT = { automatic: "Automatic", createdBy: "Created by", member: "member", members: "members" } as const;

interface RoleRowShown {
  readonly name: string;
  readonly href: string;
  readonly detail: string;
  readonly automatic: string | null;
  readonly members: readonly RoleRowMember[];
  readonly memberNames: readonly IdentityName[];
}

interface RowsOf {
  readonly roles: readonly Role[];
  readonly everyone: readonly Identity[];
  readonly me: IdentityName;
}

function countOf(count: number): string {
  return counted({ count, many: TEXT.members, one: TEXT.member });
}

function facesOf(names: readonly IdentityName[], everyone: readonly Identity[]): readonly RoleRowMember[] {
  return names.slice(FIRST, FACES).map((name) => ({
    agent: everyone.some((identity) => identity.name === name && identity.kind === "agent"),
    name,
  }));
}

function hrefOfRole(name: RoleName): string {
  return hrefOf({ name: "role", role: name });
}

function myAgentsRows(everyone: readonly Identity[], me: IdentityName): readonly RoleRowShown[] {
  const names = myAgentsOf({ everyone, me }).map((identity) => identity.name);
  return [reservedRoleName]
    .filter((name) => isRoleName(name))
    .map((name) => ({
      automatic: TEXT.automatic,
      detail: countOf(names.length),
      href: hrefOfRole(name),
      memberNames: names,
      members: facesOf(names, everyone),
      name,
    }));
}

function detailOf(role: Role): string {
  if (role.createdBy === null) {
    return countOf(role.members.length);
  }
  return `${countOf(role.members.length)} · ${TEXT.createdBy} ${role.createdBy}`;
}

function rowOf(role: Role, everyone: readonly Identity[]): RoleRowShown {
  return {
    automatic: null,
    detail: detailOf(role),
    href: hrefOfRole(role.name),
    memberNames: role.members,
    members: facesOf(role.members, everyone),
    name: role.name,
  };
}

function roleRowsOf({ everyone, me, roles }: RowsOf): readonly RoleRowShown[] {
  const rows = roles.map((role) => rowOf(role, everyone));
  return [...rows, ...myAgentsRows(everyone, me)].toSorted((first, second) => first.name.localeCompare(second.name));
}

export { roleRowsOf };
