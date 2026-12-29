import type { ChangeSectionRequest, ChannelName, Refusal, Section, SectionId } from "../../sdk/index.ts";
import { IDLE, SENDING, after, failed } from "./role-sending.ts";
import type { RoleSending } from "./role-sending.ts";
import type { SectionCalls } from "./section-calls.ts";
import { createListeners } from "./listeners.ts";
import { refusalOf } from "../../sdk/index.ts";
import { sameSnapshot } from "./selected.ts";

type SectionDialog =
  | { readonly kind: "closed" }
  | { readonly kind: "create"; readonly name: string }
  | { readonly kind: "rename"; readonly section: SectionId; readonly name: string }
  | { readonly kind: "delete"; readonly section: SectionId; readonly name: string }
  | { readonly kind: "place"; readonly channel: ChannelName; readonly section: SectionId | null };

interface SectionEditingSnapshot {
  readonly dialog: SectionDialog;
  readonly sending: RoleSending;
  readonly refusal: Refusal | null;
}

interface SectionEditing {
  readonly subscribe: (listener: () => void) => () => void;
  readonly snapshot: () => SectionEditingSnapshot;
  readonly openCreate: () => void;
  readonly openRename: (section: Section) => void;
  readonly openDelete: (section: Section) => void;
  readonly openPlace: (channel: ChannelName, section: SectionId | null) => void;
  readonly close: () => void;
  readonly edit: (name: string) => void;
  readonly choose: (section: SectionId | null) => void;
  readonly submit: (done: (() => void) | null) => void;
  readonly change: (section: SectionId, change: ChangeSectionRequest) => void;
  readonly place: (channel: ChannelName, section: SectionId | null) => void;
}

const CLOSED: SectionEditingSnapshot = { dialog: { kind: "closed" }, refusal: null, sending: IDLE };

async function sent(calls: SectionCalls, dialog: SectionDialog): Promise<void> {
  if (dialog.kind === "create") {
    await calls.create(dialog.name);
  }
  if (dialog.kind === "rename") {
    await calls.change(dialog.section, { name: dialog.name });
  }
  if (dialog.kind === "delete") {
    await calls.delete(dialog.section);
  }
  if (dialog.kind === "place") {
    await calls.place(dialog.channel, dialog.section);
  }
}

interface Held {
  readonly current: () => SectionEditingSnapshot;
  readonly publish: (next: SectionEditingSnapshot) => void;
  readonly opened: (dialog: SectionDialog) => void;
  readonly subscribe: SectionEditing["subscribe"];
}

function createHeld(): Held {
  const { notify, subscribe } = createListeners();
  let current = CLOSED;
  function publish(next: SectionEditingSnapshot): void {
    if (!sameSnapshot({ after: next, before: current })) {
      current = next;
      notify();
    }
  }
  return {
    current: () => current,
    opened: (dialog) => {
      publish({ dialog, refusal: null, sending: IDLE });
    },
    publish,
    subscribe,
  };
}

type Opening = Pick<SectionEditing, "choose" | "edit" | "openCreate" | "openDelete" | "openPlace" | "openRename">;

function openingOf({ current, opened, publish }: Held): Opening {
  return {
    choose: (section) => {
      const { dialog } = current();
      if (dialog.kind === "place") {
        publish({ ...current(), dialog: { ...dialog, section } });
      }
    },
    edit: (name) => {
      const { dialog } = current();
      if (dialog.kind === "create" || dialog.kind === "rename") {
        publish({ ...current(), dialog: { ...dialog, name } });
      }
    },
    openCreate: () => {
      opened({ kind: "create", name: "" });
    },
    openDelete: ({ id, name }) => {
      opened({ kind: "delete", name, section: id });
    },
    openPlace: (channel, section) => {
      opened({ channel, kind: "place", section });
    },
    openRename: ({ id, name }) => {
      opened({ kind: "rename", name, section: id });
    },
  };
}

type Asking = () => Promise<void>;

function refusingIn({ current, publish }: Held): (step: Asking) => Asking {
  return (step) => async () => {
    try {
      await step();
      publish({ ...current(), refusal: null });
    } catch (error: unknown) {
      publish({ ...current(), refusal: refusalOf(error) });
    }
  };
}

function createSectionEditing(calls: SectionCalls): SectionEditing {
  const held = createHeld();
  const { current, publish } = held;
  let queue = Promise.resolve();
  function queued(step: () => Promise<void>): void {
    queue = after({ previous: queue, step });
  }
  const refusing = refusingIn(held);
  return {
    ...openingOf(held),
    change: (section, change) => {
      queued(
        refusing(async () => {
          await calls.change(section, change);
        }),
      );
    },
    close: () => {
      publish(CLOSED);
    },
    place: (channel, section) => {
      queued(
        refusing(async () => {
          await calls.place(channel, section);
        }),
      );
    },
    snapshot: current,
    submit: (done) => {
      const asked = current();
      publish({ ...asked, sending: SENDING });
      queued(async () => {
        try {
          await sent(calls, asked.dialog);
          publish(CLOSED);
          if (done !== null) {
            done();
          }
        } catch (error: unknown) {
          publish({ ...asked, sending: failed(error) });
        }
      });
    },
    subscribe: held.subscribe,
  };
}

export { type SectionDialog, type SectionEditing, type SectionEditingSnapshot, createSectionEditing };
