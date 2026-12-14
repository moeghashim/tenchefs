import type { AgentsShown, Layout } from "../../layout/index.ts";
import type { IdentitiesTab } from "./members-tab.ts";
import type { IdentityName } from "../../sdk/index.ts";
import type { PeopleRoute } from "../../paths/index.ts";
import { hrefOf } from "../../paths/index.ts";
import { useCallback } from "react";

const FIRST_PAGE = 1;

interface Controlling {
  readonly layout: Layout;
  readonly open: IdentityName | null;
  readonly page: number;
  readonly tab: IdentitiesTab;
}

interface PeopleControls {
  readonly handleEdit: (text: string) => void;
  readonly handleShow: (shown: AgentsShown) => void;
  readonly handleToggle: () => void;
  readonly handleTurn: (page: number) => void;
}

interface Place {
  readonly open: IdentityName | null;
  readonly page: number;
  readonly tab: IdentitiesTab;
}

function routeAt({ open, page, tab }: Place): PeopleRoute {
  if (open === null) {
    return { name: tab, page };
  }
  return { identity: open, name: "profile", page };
}

export function usePeopleControls({ layout, open, page, tab }: Controlling): PeopleControls {
  const handleTurn = useCallback(
    (at: number) => {
      globalThis.location.hash = hrefOf(routeAt({ open, page: at, tab }));
    },
    [open, tab],
  );
  const restart = useCallback(() => {
    if (page !== FIRST_PAGE) {
      handleTurn(FIRST_PAGE);
    }
  }, [page, handleTurn]);
  const handleEdit = useCallback(
    (text: string) => {
      layout.filterIdentities(text);
      restart();
    },
    [layout, restart],
  );
  const handleShow = useCallback(
    (shown: AgentsShown) => {
      layout.showAgents(shown);
      restart();
    },
    [layout, restart],
  );
  const handleToggle = useCallback(() => {
    layout.toggleDeactivated();
    restart();
  }, [layout, restart]);
  return { handleEdit, handleShow, handleToggle, handleTurn };
}

export { routeAt };
export type { PeopleControls };
