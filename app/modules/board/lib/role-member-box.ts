import { IDLE, SENDING, after, failed } from "./role-sending.ts";
import type { IdentityName, RoleName } from "../../sdk/index.ts";
import type { RoleCalls } from "./role-calls.ts";
import type { RoleSending } from "./role-sending.ts";
import { createListeners } from "./listeners.ts";
import { sameSnapshot } from "./selected.ts";

const NONE = 0;
const ONE = 1;

interface MemberBoxSnapshot {
  readonly role: RoleName | null;
  readonly query: string;
  readonly highlighted: number;
  readonly sending: RoleSending;
}

interface RoleMemberBox {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => MemberBoxSnapshot;
  readonly type: (role: RoleName, query: string) => void;
  readonly highlight: (direction: "down" | "up", count: number) => void;
  readonly add: (role: RoleName, identity: IdentityName) => void;
  readonly remove: (role: RoleName, identity: IdentityName, done: () => void) => void;
}

const EMPTY: MemberBoxSnapshot = { highlighted: NONE, query: "", role: null, sending: IDLE };

function moved(highlighted: number, direction: "down" | "up", count: number): number {
  if (count === NONE) {
    return NONE;
  }
  if (direction === "down") {
    return (highlighted + ONE) % count;
  }
  return (highlighted + count - ONE) % count;
}

interface Change {
  readonly role: RoleName;
  readonly send: () => Promise<void>;
  readonly done: (() => void) | null;
}

interface Box {
  readonly current: () => MemberBoxSnapshot;
  readonly publish: (next: MemberBoxSnapshot) => void;
  readonly boxOf: (role: RoleName) => MemberBoxSnapshot;
}

function createBox(): Box & Pick<RoleMemberBox, "subscribe"> {
  const { notify, subscribe } = createListeners();
  let current = EMPTY;
  return {
    boxOf: (role) => {
      if (current.role === role) {
        return current;
      }
      return { ...EMPTY, role };
    },
    current: () => current,
    publish: (next) => {
      if (!sameSnapshot({ after: next, before: current })) {
        current = next;
        notify();
      }
    },
    subscribe,
  };
}

async function changed(box: Box, { done, role, send }: Change): Promise<void> {
  try {
    await send();
    box.publish({ ...box.boxOf(role), sending: IDLE });
    if (done !== null) {
      done();
    }
  } catch (error: unknown) {
    box.publish({ ...box.boxOf(role), sending: failed(error) });
  }
}

function changing(box: Box): (asked: Change) => void {
  let queue = Promise.resolve();
  return (asked) => {
    box.publish({ ...box.boxOf(asked.role), sending: SENDING });
    queue = after({
      previous: queue,
      step: async () => {
        await changed(box, asked);
      },
    });
  };
}

function createRoleMemberBox(calls: RoleCalls): RoleMemberBox {
  const box = createBox();
  const { boxOf, current, publish } = box;
  const change = changing(box);
  return {
    add: (role, identity) => {
      publish({ ...boxOf(role), highlighted: NONE, query: "" });
      change({
        done: null,
        role,
        send: async () => {
          await calls.addMember(role, identity);
        },
      });
    },
    highlight: (direction, count) => {
      publish({ ...current(), highlighted: moved(current().highlighted, direction, count) });
    },
    remove: (role, identity, done) => {
      change({
        done,
        role,
        send: async () => {
          await calls.removeMember(role, identity);
        },
      });
    },
    snapshot: current,
    subscribe: box.subscribe,
    type: (role, query) => {
      publish({ ...boxOf(role), highlighted: NONE, query, sending: IDLE });
    },
  };
}

export type { MemberBoxSnapshot, RoleMemberBox };
export { createRoleMemberBox };
