import type { RoleCalls, RoleCallsClient } from "./role-calls.ts";
import type { Roles, RolesClient } from "./roles-slice.ts";
import type { SectionCalls, SectionCallsClient } from "./section-calls.ts";
import type { Sections, SectionsClient } from "./sections-slice.ts";
import type { Part } from "./slice.ts";
import { createPart } from "./slice.ts";
import { createRoleCalls } from "./role-calls.ts";
import { createSectionCalls } from "./section-calls.ts";
import { rolesSlice } from "./roles-slice.ts";
import { sectionsSlice } from "./sections-slice.ts";

type ListPartsClient = RoleCallsClient & RolesClient & SectionCallsClient & SectionsClient;

interface ListCalls {
  readonly roleCalls: RoleCalls;
  readonly sectionCalls: SectionCalls;
}

interface ListsHeld {
  readonly roles: Roles;
  readonly sections: Sections;
}

interface ListParts extends ListCalls {
  readonly roles: Part<Roles>;
  readonly sections: Part<Sections>;
}

interface ListPartsOptions {
  readonly changed: () => void;
  readonly client: ListPartsClient;
}

function listPartsOf({ changed, client }: ListPartsOptions): ListParts {
  const roles = createPart({ changed, client, slice: rolesSlice });
  const sections = createPart({ changed, client, slice: sectionsSlice });
  return {
    roleCalls: createRoleCalls({ client, roles }),
    roles,
    sectionCalls: createSectionCalls({ client, sections }),
    sections,
  };
}

function listsHeld({ roles, sections }: ListParts): ListsHeld {
  return { roles: roles.state(), sections: sections.state() };
}

function listCalls({ roleCalls, sectionCalls }: ListParts): ListCalls {
  return { roleCalls, sectionCalls };
}

export { type ListCalls, type ListParts, type ListPartsClient, type ListsHeld, listCalls, listPartsOf, listsHeld };
