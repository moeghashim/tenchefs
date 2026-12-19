import type { IdentityRowParts } from "./parts.ts";
import type { ReactNode } from "react";

interface PageTab {
  readonly href: string;
  readonly label: string;
  readonly current: boolean;
}

interface PageTabsParts {
  readonly label: string;
  readonly tabs: readonly PageTab[];
}

interface RoleChipsParts {
  readonly label: string;
  readonly names: readonly string[];
}

interface RoleRowMember {
  readonly name: string;
  readonly agent: boolean;
}

interface RoleRowParts {
  readonly href: string;
  readonly name: string;
  readonly detail: string;
  readonly automatic: string | null;
  readonly members: readonly RoleRowMember[];
}

interface MemberRemoval {
  readonly label: string;
  readonly onRemove: () => void;
}

interface MemberRowParts extends IdentityRowParts {
  readonly remove: MemberRemoval | null;
}

interface RoleTitleParts {
  readonly backHref: string;
  readonly backLabel: string;
  readonly name: string;
  readonly detail: string;
  readonly children?: ReactNode;
}

export type {
  MemberRemoval,
  MemberRowParts,
  PageTab,
  PageTabsParts,
  RoleChipsParts,
  RoleRowMember,
  RoleRowParts,
  RoleTitleParts,
};
