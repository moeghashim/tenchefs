import { IDLE, SENDING, after, failed } from "./role-sending.ts";
import type { RoleCalls } from "./role-calls.ts";
import type { RoleName } from "../../sdk/index.ts";
import type { RoleSending } from "./role-sending.ts";
import { createListeners } from "./listeners.ts";
import { sameSnapshot } from "./selected.ts";

type RoleDialog =
  | { readonly kind: "closed" }
  | { readonly kind: "create"; readonly name: string }
  | { readonly kind: "rename"; readonly role: RoleName; readonly name: string }
  | { readonly kind: "delete"; readonly role: RoleName };

interface RoleDialogsSnapshot {
  readonly dialog: RoleDialog;
  readonly sending: RoleSending;
}

interface RoleDialogs {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => RoleDialogsSnapshot;
  readonly openCreate: () => void;
  readonly openRename: (role: RoleName) => void;
  readonly openDelete: (role: RoleName) => void;
  readonly close: () => void;
  readonly edit: (name: string) => void;
  readonly submit: (done: (name: RoleName | null) => void) => void;
}

const CLOSED: RoleDialogsSnapshot = { dialog: { kind: "closed" }, sending: IDLE };

async function sent(calls: RoleCalls, dialog: RoleDialog): Promise<RoleName | null> {
  if (dialog.kind === "create") {
    const name = await calls.create(dialog.name.trim());
    return name;
  }
  if (dialog.kind === "rename") {
    const name = await calls.rename(dialog.role, dialog.name.trim());
    return name;
  }
  if (dialog.kind === "delete") {
    await calls.delete(dialog.role);
  }
  return null;
}

interface Sending {
  readonly calls: RoleCalls;
  readonly asked: RoleDialogsSnapshot;
  readonly publish: (next: RoleDialogsSnapshot) => void;
  readonly done: (name: RoleName | null) => void;
}

async function sendDialog({ asked, calls, done, publish }: Sending): Promise<void> {
  try {
    const name = await sent(calls, asked.dialog);
    publish(CLOSED);
    done(name);
  } catch (error: unknown) {
    publish({ ...asked, sending: failed(error) });
  }
}

function createRoleDialogs(calls: RoleCalls): RoleDialogs {
  const { notify, subscribe } = createListeners();
  let current = CLOSED;
  let queue = Promise.resolve();
  function publish(next: RoleDialogsSnapshot): void {
    if (!sameSnapshot({ after: next, before: current })) {
      current = next;
      notify();
    }
  }
  function opened(dialog: RoleDialog): void {
    publish({ dialog, sending: IDLE });
  }
  return {
    close: () => {
      publish(CLOSED);
    },
    edit: (name) => {
      const { dialog } = current;
      if (dialog.kind === "create" || dialog.kind === "rename") {
        publish({ ...current, dialog: { ...dialog, name } });
      }
    },
    openCreate: () => {
      opened({ kind: "create", name: "" });
    },
    openDelete: (role) => {
      opened({ kind: "delete", role });
    },
    openRename: (role) => {
      opened({ kind: "rename", name: role, role });
    },
    snapshot: () => current,
    submit: (done) => {
      const asked = current;
      publish({ ...asked, sending: SENDING });
      queue = after({
        previous: queue,
        step: async () => {
          await sendDialog({ asked, calls, done, publish });
        },
      });
    },
    subscribe,
  };
}

export type { RoleDialog, RoleDialogs };
export { createRoleDialogs };
