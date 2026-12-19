import type { Identity, IdentityName, Role } from "../../sdk/index.ts";
import { isNoReply } from "../../identities/no-replies.ts";
import { reservedRoleName } from "../../roles/index.ts";

interface IdentitySuggestion {
  readonly kind: "identity";
  readonly identity: Identity;
}

interface RoleSuggestion {
  readonly kind: "role";
  readonly name: string;
  readonly members: number;
}

type MentionSuggestion = IdentitySuggestion | RoleSuggestion;

interface Mentionable {
  readonly identities: () => readonly Identity[];
  readonly roles: () => readonly Role[];
  readonly me: () => IdentityName | null;
  readonly members: () => readonly IdentityName[];
}

function nameOf(suggestion: MentionSuggestion): string {
  if (suggestion.kind === "role") {
    return suggestion.name;
  }
  return suggestion.identity.name;
}

function byName(first: MentionSuggestion, second: MentionSuggestion): number {
  return nameOf(first).localeCompare(nameOf(second));
}

function unmentionable(identity: Identity): boolean {
  return identity.deactivated === true || isNoReply(identity);
}

function startsWithTyped(identity: Identity, prefix: string): boolean {
  const displayName = identity.displayName ?? "";
  return identity.name.startsWith(prefix) || displayName.toLowerCase().startsWith(prefix);
}

function isTopLevelAgentOf(identity: Identity, me: IdentityName): boolean {
  return (
    identity.kind === "agent" &&
    identity.owner === me &&
    (identity.broughtInBy ?? null) === null &&
    identity.deactivated !== true
  );
}

function myAgents(sources: Mentionable): readonly RoleSuggestion[] {
  const me = sources.me();
  if (me === null) {
    return [];
  }
  const members = sources.identities().filter((identity) => isTopLevelAgentOf(identity, me)).length;
  return [{ kind: "role", members, name: reservedRoleName }];
}

function rolesOf(sources: Mentionable): readonly RoleSuggestion[] {
  const roles = sources.roles().map(
    (role): RoleSuggestion => ({
      kind: "role",
      members: role.members.length,
      name: role.name,
    }),
  );
  return [...roles, ...myAgents(sources)];
}

function membersFirst(
  matches: readonly MentionSuggestion[],
  members: readonly IdentityName[],
): readonly MentionSuggestion[] {
  const named = new Map(matches.map((suggestion) => [nameOf(suggestion), suggestion] as const));
  const first = members.flatMap((name) => named.get(name) ?? []);
  const listed = new Set<string>(members);
  return [...first, ...matches.filter((suggestion) => !listed.has(nameOf(suggestion)))];
}

interface Typed {
  readonly sources: Mentionable;
  readonly prefix: string;
}

function mentionSuggestionsOf({ prefix, sources }: Typed): readonly MentionSuggestion[] {
  const identities = sources
    .identities()
    .filter((identity) => !unmentionable(identity) && startsWithTyped(identity, prefix))
    .map((identity): MentionSuggestion => ({ identity, kind: "identity" }));
  const roles = rolesOf(sources).filter((role) => role.name.startsWith(prefix));
  return membersFirst([...identities, ...roles].toSorted(byName), sources.members());
}

export { type MentionSuggestion, mentionSuggestionsOf, nameOf, unmentionable };
