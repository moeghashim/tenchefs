import type { ListRolesResponse, Role, RoleDeletedEvent, RoleEvent, RoleResponse } from "../../index.ts";
import { isRoleName, roleNamePattern } from "../../index.ts";
import { IdentityNameSchema } from "../../../identities/server.ts";
import { IsoTimeSchema } from "../../../time/server.ts";
import { Schema } from "effect";
import { matchesWire } from "../../../http/index.ts";

const RoleNameSchema = Schema.String.check(Schema.isPattern(roleNamePattern).abort()).pipe(
  Schema.refine(isRoleName, { identifier: "RoleName" }),
);

const RoleSchema = matchesWire<Role>()(
  Schema.Struct({
    createdAt: IsoTimeSchema,
    createdBy: Schema.NullOr(IdentityNameSchema),
    members: Schema.Array(IdentityNameSchema),
    name: RoleNameSchema,
  }),
);

export const CreateRoleRequestSchema = Schema.Struct({ name: RoleNameSchema });

export const RenameRoleRequestSchema = Schema.Struct({ name: RoleNameSchema });

export const AddRoleMemberRequestSchema = Schema.Struct({ identity: IdentityNameSchema });

export const RoleResponseSchema = matchesWire<RoleResponse>()(Schema.Struct({ role: RoleSchema }));

export const ListRolesResponseSchema = matchesWire<ListRolesResponse>()(
  Schema.Struct({ roles: Schema.Array(RoleSchema) }),
);

export const RoleEventSchema = matchesWire<RoleEvent>()(
  Schema.Struct({
    renamedFrom: Schema.optionalKey(RoleNameSchema),
    role: RoleSchema,
    type: Schema.Literal("role"),
  }),
);

export const RoleDeletedEventSchema = matchesWire<RoleDeletedEvent>()(
  Schema.Struct({ role: RoleSchema, type: Schema.Literal("role-deleted") }),
);
