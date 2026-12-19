import type { Identity, IdentityName } from "../../sdk/index.ts";
import { hrefOf, pageOf } from "../../paths/index.ts";
import type { Route } from "../../paths/index.ts";

type MembersTab = "people" | "agents" | "roles";

type IdentitiesTab = Exclude<MembersTab, "roles">;

type MembersRoute = Extract<Route, { readonly name: "people" | "agents" | "profile" | "roles" | "role" }>;

type IdentitiesRoute = Extract<MembersRoute, { readonly name: "people" | "agents" | "profile" }>;

type ProfileRoute = Extract<Route, { readonly name: "profile" }>;

interface Placing<Shown extends MembersRoute> {
  readonly route: Shown;
  readonly everyone: readonly Identity[];
}

interface Listing {
  readonly identity: Identity;
  readonly tab: IdentitiesTab;
}

interface Owning {
  readonly everyone: readonly Identity[];
  readonly me: IdentityName;
}

function kindTab(open: Identity | null): IdentitiesTab {
  if (open === null) {
    return "people";
  }
  if (open.kind === "agent") {
    return "agents";
  }
  return "people";
}

function profileTab({ everyone, route }: Placing<ProfileRoute>): IdentitiesTab {
  return kindTab(everyone.find((identity) => identity.name === route.identity) ?? null);
}

function identitiesTabOf({ everyone, route }: Placing<IdentitiesRoute>): IdentitiesTab {
  if (route.name !== "profile") {
    return route.name;
  }
  return profileTab({ everyone, route });
}

function listedOn({ identity, tab }: Listing): boolean {
  if (tab === "agents") {
    return identity.kind === "agent";
  }
  return identity.kind === "human";
}

function isMyAgent(identity: Identity, me: IdentityName): boolean {
  return identity.kind === "agent" && identity.owner === me && (identity.broughtInBy ?? null) === null;
}

function myAgentsOf({ everyone, me }: Owning): readonly Identity[] {
  return everyone.filter((identity) => isMyAgent(identity, me) && identity.deactivated !== true);
}

function profileCloseHref({ everyone, route }: Placing<ProfileRoute>): string {
  return hrefOf({ name: profileTab({ everyone, route }), page: pageOf(route) });
}

export { identitiesTabOf, listedOn, myAgentsOf, profileCloseHref };
export type { IdentitiesRoute, IdentitiesTab, MembersRoute, MembersTab };
