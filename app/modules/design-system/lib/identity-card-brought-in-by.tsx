import type { IdentityCardLink } from "./identity-card-parts.ts";
import { QuietLink } from "./quiet-link.tsx";
import type { ReactNode } from "react";
import { textWith } from "../../text/index.ts";

interface IdentityCardBroughtInByParts {
  readonly bringer: IdentityCardLink;
}

export function IdentityCardBroughtInBy({ bringer }: IdentityCardBroughtInByParts): ReactNode {
  return (
    <p className="text-[13px] leading-5 text-muted-foreground">
      {textWith("identityCardBroughtInBy.by", {
        name: <QuietLink href={bringer.href}>{`@${bringer.name}`}</QuietLink>,
      })}
    </p>
  );
}
