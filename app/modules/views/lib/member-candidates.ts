import type { Identity, IdentityName } from "../../sdk/index.ts";

const NONE = 0;

interface Candidates {
  readonly everyone: readonly Identity[];
  readonly members: readonly IdentityName[];
  readonly query: string;
}

function matches(identity: Identity, typed: string): boolean {
  const displayName = (identity.displayName ?? "").toLowerCase();
  return identity.name.includes(typed) || displayName.includes(typed);
}

function candidatesOf({ everyone, members, query }: Candidates): readonly Identity[] {
  const typed = query.trim().toLowerCase().replace(/^@/u, "");
  if (typed.length === NONE) {
    return [];
  }
  return everyone.filter(
    (identity) => identity.deactivated !== true && !members.includes(identity.name) && matches(identity, typed),
  );
}

export { candidatesOf };
