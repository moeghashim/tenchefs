import type { Role } from "../../sdk/index.ts";
import { shortDateOf } from "../../format/index.ts";
import { textOf } from "../../text/index.ts";

interface DetailOf {
  readonly role: Role | null;
  readonly row: { readonly name: string; readonly detail: string };
}

function roleDetailOf({ role, row }: DetailOf): string {
  if (role === null) {
    return textOf("roleDetailLine.myAgents", { detail: row.detail, name: row.name });
  }
  return textOf("roleDetailLine.role", { date: shortDateOf(role.createdAt), detail: row.detail, name: row.name });
}

export { roleDetailOf };
