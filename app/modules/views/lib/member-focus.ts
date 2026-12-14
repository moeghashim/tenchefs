import type { Identity } from "../../sdk/index.ts";
import type { Route } from "../../paths/index.ts";
import { profileHref } from "../../paths/index.ts";

const PANEL = 'aside[aria-label="Role"]';

interface NextFocus {
  readonly after: Identity | null;
  readonly route: Route;
}

function nextFocusOf({ after, route }: NextFocus): string {
  if (after === null) {
    return `${PANEL} [role="combobox"][aria-label="Add member"]`;
  }
  return `${PANEL} a[href="${profileHref({ identity: after.name, route })}"]`;
}

export { nextFocusOf };
