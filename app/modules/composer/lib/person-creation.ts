import type { IdentityName, Refusal } from "../../sdk/index.ts";
import type { IdentityActions } from "./identity-actions.ts";
import type { IdentityList } from "./identity-list.ts";
import { listenersOf } from "./listeners.ts";
import { refusalOf } from "../../sdk/index.ts";

type AddState = { readonly status: "idle" | "adding" } | (Refusal & { readonly status: "failed" });

interface PersonCreationSnapshot {
  readonly open: boolean;
  readonly name: string;
  readonly displayName: string;
  readonly admin: boolean;
  readonly add: AddState;
}

interface PersonCreation {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => PersonCreationSnapshot;
  readonly open: () => void;
  readonly close: () => void;
  readonly editName: (name: string) => void;
  readonly editDisplayName: (displayName: string) => void;
  readonly turnAdmin: (admin: boolean) => void;
  readonly add: (added: (name: IdentityName) => void) => void;
}

interface PersonCreationOptions {
  readonly actions: (name: IdentityName) => Pick<IdentityActions, "showLoginLink">;
  readonly list: IdentityList;
}

interface Sending {
  readonly previous: Promise<void>;
  readonly asked: PersonCreationSnapshot;
  readonly added: (name: IdentityName) => void;
}

const EMPTY: PersonCreationSnapshot = { add: { status: "idle" }, admin: false, displayName: "", name: "", open: false };

type Person = Pick<PersonCreationSnapshot, "admin" | "displayName" | "name">;

function personOf({ admin, displayName, name }: Person): Person {
  return { admin, displayName: displayName.trim(), name: name.trim() };
}

function createPersonCreation({ actions, list }: PersonCreationOptions): PersonCreation {
  const listeners = listenersOf(list.show);
  let current = EMPTY;
  let queue = Promise.resolve();

  function publish(next: PersonCreationSnapshot): void {
    current = next;
    listeners.notify();
  }

  async function sendAfter({ added, asked, previous }: Sending): Promise<void> {
    await previous;
    try {
      const { loginLink, name } = await list.calls.createPerson(personOf(asked));
      actions(name).showLoginLink(loginLink);
      publish(EMPTY);
      added(name);
    } catch (error: unknown) {
      publish({ ...asked, add: { ...refusalOf(error), status: "failed" } });
    }
  }

  return {
    add: (added) => {
      const asked = current;
      publish({ ...asked, add: { status: "adding" } });
      queue = sendAfter({ added, asked, previous: queue });
    },
    close: () => {
      publish(EMPTY);
    },
    editDisplayName: (displayName) => {
      publish({ ...current, displayName });
    },
    editName: (name) => {
      publish({ ...current, name });
    },
    open: () => {
      publish({ ...current, open: true });
    },
    snapshot: () => current,
    subscribe: listeners.add,
    turnAdmin: (admin) => {
      publish({ ...current, admin });
    },
  };
}

export { type PersonCreation, createPersonCreation };
