import { AddPersonButton } from "./add-person-button.tsx";
import { MembersHeader } from "./members-header.tsx";
import { Pane } from "../../design-system/layout.tsx";
import { PeopleRows } from "./people-rows.tsx";
import { PeopleToolbar } from "./people-toolbar.tsx";
import type { PeopleViewing } from "./use-people-view.ts";
import type { ReactNode } from "react";
import { countedText } from "../../text/index.ts";
import { usePeopleView } from "./use-people-view.ts";

const COUNTED = { agents: "identitiesPane.agents", people: "identitiesPane.people" } as const;

export function IdentitiesPane(props: PeopleViewing): ReactNode {
  const { identities, me, open, tab } = props;
  const view = usePeopleView({ identities, layout: props.layout, me, open, page: props.page, tab });
  return (
    <Pane>
      <MembersHeader
        creation={identities.creation}
        description={countedText({ count: view.listed, key: COUNTED[tab] })}
        tab={tab}
      >
        {tab === "people" && <AddPersonButton creation={identities.personCreation} />}
      </MembersHeader>
      <PeopleToolbar
        agents={tab === "agents"}
        agentsShown={view.agentsShown}
        controls={view.controls}
        counts={view.counts}
        filter={view.filter}
        showDeactivated={view.showDeactivated}
        shown={view.shown}
      />
      <PeopleRows
        keymap={props.keymap}
        listed={view.everyone}
        me={me}
        open={open}
        route={view.route}
        shown={view.shown.rows}
      />
    </Pane>
  );
}
