import { Argument, Command } from "effect/cli";
import { Array as Arr, Option } from "effect";
import type { ListRolesResponse, RoleResponse } from "../../../roles/index.ts";
import { fields, shown, table, timeText } from "./text-shapes.ts";
import { answer } from "./output.ts";

const NONE = 0;

function membersText(members: readonly string[]): string {
  if (members.length === NONE) {
    return "none";
  }
  return Arr.join(
    Arr.map(members, (member) => `@${member}`),
    ", ",
  );
}

function rolesText({ roles }: ListRolesResponse): string {
  return table({
    columns: [
      { cell: ({ name }) => `@${name}`, header: "ROLE" },
      { cell: ({ members }) => membersText(members), header: "MEMBERS" },
    ],
    empty: "No roles.",
    rows: roles,
  });
}

function roleText({ role }: RoleResponse): string {
  return fields([
    ["Role", shown(`@${role.name}`)],
    ["Members", shown(membersText(role.members))],
    ["Created by", Option.map(Option.fromNullishOr(role.createdBy), (creator) => `@${creator}`)],
    ["Created", shown(timeText(role.createdAt))],
  ]);
}

function roleChanged(done: string): (changed: RoleResponse) => string {
  return ({ role }) => `${done} @${role.name}: ${membersText(role.members)}.`;
}

const roleName = Argument.String("name").pipe(Argument.withDescription("The role's name."));

const identityArgument = Argument.String("identity").pipe(Argument.withDescription("The identity's name."));

const roleListCommand = Command.make("list", {}, () =>
  answer({ call: (client) => client.listRoles(), text: rolesText }),
).pipe(Command.withDescription("List every role, by name, with its members."));

const roleGetCommand = Command.make("get", { name: roleName }, ({ name }) =>
  answer({ call: (client) => client.getRole(name), text: roleText }),
).pipe(Command.withDescription("Show one role and its members."));

const roleCreateCommand = Command.make(
  "create",
  {
    name: Argument.String("name").pipe(
      Argument.withDescription("1-64 lowercase letters, digits or '-', a name no identity has."),
    ),
  },
  ({ name }) => answer({ call: (client) => client.createRole({ name }), text: roleChanged("Created") }),
).pipe(Command.withDescription("Create a role with no members (admin only)."));

const roleRenameCommand = Command.make(
  "rename",
  { name: roleName, to: Argument.String("new-name").pipe(Argument.withDescription("The role's new name.")) },
  ({ name, to }) => answer({ call: (client) => client.renameRole(name, { name: to }), text: roleChanged("Renamed") }),
).pipe(Command.withDescription("Rename a role (admin only)."));

const roleDeleteCommand = Command.make("delete", { name: roleName }, ({ name }) =>
  answer({ call: (client) => client.deleteRole(name), text: roleChanged("Deleted") }),
).pipe(Command.withDescription("Delete a role (admin only). Its members stay on the board."));

const roleAddCommand = Command.make("add", { role: roleName, who: identityArgument }, ({ role, who }) =>
  answer({ call: (client) => client.addRoleMember(role, who), text: roleChanged("Updated") }),
).pipe(Command.withDescription("Add an identity, a person or an agent, to a role (admin only)."));

const roleRemoveCommand = Command.make("remove", { role: roleName, who: identityArgument }, ({ role, who }) =>
  answer({ call: (client) => client.removeRoleMember(role, who), text: roleChanged("Updated") }),
).pipe(Command.withDescription("Remove an identity from a role (admin only)."));

const roleCommand = Command.make("role").pipe(
  Command.withDescription(
    "List, get, create, rename and delete roles, and add or remove their members. A role is a named set of identities.",
  ),
  Command.withSubcommands([
    roleListCommand,
    roleGetCommand,
    roleCreateCommand,
    roleRenameCommand,
    roleDeleteCommand,
    roleAddCommand,
    roleRemoveCommand,
  ]),
);

export { roleCommand };
