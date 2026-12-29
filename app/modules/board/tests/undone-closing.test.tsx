import { bothShown, postedIn } from "./held-store.ts";
import { expect, it, vi } from "vitest";
import type { BoardStore } from "../index.ts";
import type { TopLevelMessage } from "../../sdk/index.ts";

interface Asking {
  readonly parent: TopLevelMessage;
  readonly store: BoardStore;
  readonly thread: () => { readonly parent: TopLevelMessage };
}

async function closed({ parent, store, thread }: Asking): Promise<TopLevelMessage> {
  store.calls.close(parent.id);
  await vi.waitFor(() => {
    expect(thread().parent.closedAt).toBeTypeOf("string");
  });
  return thread().parent;
}

async function reopened({ parent, store, thread }: Asking): Promise<void> {
  store.calls.reopen(parent.id);
  await vi.waitFor(() => {
    expect(thread().parent).not.toHaveProperty("closedAt");
  });
}

it("a close heard live after the person has reopened the thread leaves it open", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const parent = await postedIn("web-undone-closing");
  const { hand, store, thread } = await bothShown({ parent });
  const undone = await closed({ parent, store, thread });
  await reopened({ parent, store, thread });

  hand.send({ parent: undone, type: "thread" });

  expect(thread().parent).not.toHaveProperty("closedAt");
});

it("a close after the one the person undid closes the thread again", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const parent = await postedIn("web-undone-closed-again");
  const { hand, store, thread } = await bothShown({ parent });
  await closed({ parent, store, thread });
  await reopened({ parent, store, thread });
  const again = await closed({ parent, store, thread });

  hand.send({ parent: again, type: "thread" });

  expect(thread().parent.closedAt).toBe(again.closedAt);
});
