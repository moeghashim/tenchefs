import type { Role } from "../../sdk/index.ts";
import { shortDateOf } from "../../format/index.ts";

interface DetailOf {
  readonly role: Role | null;
  readonly row: { readonly name: string; readonly detail: string };
}

function roleDetailOf({ role, row }: DetailOf): string {
  if (role === null) {
    return `${row.detail} · Mentioning ${row.name} in a message mentions each of your agents`;
  }
  return `${row.detail} · ${shortDateOf(role.createdAt)} · Mentioning ${row.name} in a message mentions each member`;
}

export { roleDetailOf };
