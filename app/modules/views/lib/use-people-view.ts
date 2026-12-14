import type { AgentsShown, Layout } from "../../layout/index.ts";
import type { Identity, IdentityName } from "../../sdk/index.ts";
import { active, chosen, countsOf, named, pageOf } from "./people-filters.ts";
import { routeAt, usePeopleControls } from "./use-people-controls.ts";
import type { Identities } from "../../composer/index.ts";
import type { IdentitiesTab } from "./members-tab.ts";
import type { Keymap } from "../../keymap/index.ts";
import type { PeopleControls } from "./use-people-controls.ts";
import type { PeoplePage } from "./people-filters.ts";
import type { PeopleRoute } from "../../paths/index.ts";
import { listedOn } from "./members-tab.ts";
import { useSyncExternalStore } from "react";

interface Viewing {
  readonly identities: Identities;
  readonly layout: Layout;
  readonly me: IdentityName;
  readonly open: IdentityName | null;
  readonly page: number;
  readonly tab: IdentitiesTab;
}

interface PeopleViewing extends Viewing {
  readonly keymap: Keymap;
}

interface PeopleShown {
  readonly agentsShown: AgentsShown;
  readonly controls: PeopleControls;
  readonly counts: Readonly<Record<AgentsShown, number>>;
  readonly everyone: readonly Identity[];
  readonly filter: string;
  readonly listed: number;
  readonly route: PeopleRoute;
  readonly showDeactivated: boolean;
  readonly shown: PeoplePage;
}

function shownOn(tab: Viewing["tab"], agentsShown: AgentsShown): AgentsShown {
  if (tab === "agents") {
    return agentsShown;
  }
  return "all";
}

export type { PeopleViewing };

export function usePeopleView({ identities, layout, me, open, page, tab }: Viewing): PeopleShown {
  const everyone = useSyncExternalStore(identities.subscribe, identities.snapshot);
  const state = useSyncExternalStore(layout.subscribe, layout.snapshot);
  const onTab = everyone.filter((identity) => listedOn({ identity, tab }));
  const listed = active({ listed: onTab, showDeactivated: state.showDeactivated });
  const matching = named({ filter: state.identityFilter, listed });
  const agentsShown = shownOn(tab, state.agentsShown);
  const shown = pageOf({ asked: page, shown: chosen({ listed: matching, me, shown: agentsShown }) });
  const controls = usePeopleControls({ layout, open, page, tab });
  return {
    agentsShown,
    controls,
    counts: countsOf({ listed: matching, me }),
    everyone,
    filter: state.identityFilter,
    listed: listed.length,
    route: routeAt({ open, page: shown.page, tab }),
    showDeactivated: state.showDeactivated,
    shown,
  };
}
