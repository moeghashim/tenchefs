import { Array as Arr, pipe } from "effect";
import { HelperRow } from "./helper-row.tsx";
import type { ReactNode } from "react";
import type { Route } from "../route.ts";
import { SideSection } from "./side-section.tsx";
import { helpers } from "../sample.ts";

interface SidebarHelpersProps {
  readonly route: Route;
}

const TEXT = {
  label: "Bots we build",
  later: "A new bot shows here after its first merge.",
} as const;

function openHelper(route: Route): string {
  if (route.page === "helper") {
    return route.name;
  }
  return "";
}

export function SidebarHelpers(props: SidebarHelpersProps): ReactNode {
  const open = openHelper(props.route);
  return (
    <SideSection label={TEXT.label}>
      {pipe(
        helpers,
        Arr.map((helper) => <HelperRow current={helper.channel === open} helper={helper} key={helper.channel} />),
      )}
      <p className="px-3 pt-1 text-xs text-muted-foreground">{TEXT.later}</p>
    </SideSection>
  );
}
