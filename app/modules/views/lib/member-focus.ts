import type { Identity } from "../../sdk/index.ts";
import type { Route } from "../../paths/index.ts";
import { labelled } from "../../text/index.ts";
import { profileHref } from "../../paths/index.ts";

interface NextFocus {
  readonly after: Identity | null;
  readonly route: Route;
}

function nextFocusOf({ after, route }: NextFocus): string {
  const panel = `aside${labelled("regions.role")}`;
  if (after === null) {
    return `${panel} [role="combobox"]${labelled("addMemberBox.label")}`;
  }
  return `${panel} a[href="${profileHref({ identity: after.name, route })}"]`;
}

export { nextFocusOf };
