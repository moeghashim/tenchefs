import { Chip, FilterField } from "../../design-system/controls.tsx";
import { AgentsFilter } from "./agents-filter.tsx";
import type { AgentsShown } from "../../layout/index.ts";
import type { PeopleControls } from "./use-people-controls.ts";
import type { PeoplePage } from "./people-filters.ts";
import { PeoplePager } from "./people-pager.tsx";
import type { ReactNode } from "react";
import { Toolbar } from "../../design-system/layout.tsx";

const TEXT = { deactivated: "Show deactivated", filter: "Filter by name" } as const;
const ONE_PAGE = 1;

interface PeopleToolbarProps {
  readonly agents: boolean;
  readonly agentsShown: AgentsShown;
  readonly controls: PeopleControls;
  readonly counts: Readonly<Record<AgentsShown, number>>;
  readonly filter: string;
  readonly shown: PeoplePage;
  readonly showDeactivated: boolean;
}

export function PeopleToolbar(props: PeopleToolbarProps): ReactNode {
  const { controls, shown } = props;
  return (
    <Toolbar>
      <FilterField label={TEXT.filter} onEdit={controls.handleEdit} value={props.filter} />
      {props.agents && <AgentsFilter counts={props.counts} onShow={controls.handleShow} value={props.agentsShown} />}
      <Chip onClick={controls.handleToggle} pressed={props.showDeactivated}>
        {TEXT.deactivated}
      </Chip>
      {shown.pages > ONE_PAGE && <PeoplePager onTurn={controls.handleTurn} shown={shown} />}
    </Toolbar>
  );
}
