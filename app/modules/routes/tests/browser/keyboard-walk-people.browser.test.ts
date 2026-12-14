import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import { copied, copiesRecorded, walk } from "./walk.ts";
import { inPane, inProfile } from "./regions.ts";
import type { Step } from "./walk.ts";
import { test as base } from "@playwright/test";
import { createTestAgent } from "../../../testing/index.ts";
import { logIn } from "./login.ts";
import { probeFixtures } from "./probe.ts";
import { unique } from "./names.ts";

const test = base.extend(probeFixtures);

interface Cast {
  readonly ada: string;
  readonly aide: string;
  readonly gone: string;
  readonly prefix: string;
  readonly theirs: string;
  readonly viewer: string;
}

interface Walking {
  readonly cast: Cast;
  readonly page: Page;
}

interface Choice {
  readonly item: string;
  readonly of: string;
}

function row({ page }: Walking, label: string): Locator {
  return inPane(page)
    .getByRole("list", { exact: true, name: "Identities" })
    .getByRole("link", { exact: true, name: label });
}

function agentsShown({ page }: Walking, label: string): Locator {
  return inPane(page)
    .getByRole("radiogroup", { exact: true, name: "Agents shown" })
    .getByRole("radio", { checked: true, exact: true, name: label });
}

function deactivatedChip({ page }: Walking, pressed: boolean): Locator {
  return inPane(page).getByRole("button", { exact: true, name: "Show deactivated", pressed });
}

function menuOf({ page }: Walking, name: string): Locator {
  return page.getByRole("menu", { exact: true, name: `@${name} actions` });
}

function choice(walking: Walking, { item, of }: Choice): Locator {
  return menuOf(walking, of).getByRole("menuitem", { exact: true, name: item });
}

function rows(walking: Walking): Readonly<Record<"ada" | "aide" | "gone" | "theirs" | "viewer", Locator>> {
  const { cast } = walking;
  return {
    ada: row(walking, `${cast.ada}, Offline`),
    aide: row(walking, `${cast.aide}, Offline`),
    gone: row(walking, `${cast.gone}, Offline`),
    theirs: row(walking, `${cast.theirs}, Offline`),
    viewer: row(walking, `${cast.viewer}, Online`),
  };
}

async function castOnPeople(page: Page, url: string): Promise<Cast> {
  const prefix = unique("browser-walk-people");
  const cast = {
    ada: `${prefix}-ada`,
    aide: `${prefix}-bot`,
    gone: `${prefix}-gone`,
    prefix,
    theirs: `${prefix}-theirs`,
    viewer: `${prefix}-viewer`,
  };
  const viewer = await newIdentity({ kind: "human", name: cast.viewer });
  await newIdentity({ kind: "human", name: cast.ada });
  await newIdentity({ kind: "human", name: cast.gone });
  await adminClient().deactivateIdentity(cast.gone);
  await createTestAgent({ by: viewer.client, displayName: cast.aide, name: cast.aide });
  await createTestAgent({ by: adminClient(), displayName: cast.theirs, name: cast.theirs, owner: "admin" });
  await logIn({ page, token: viewer.token, url });
  return cast;
}

function filterStep(walking: Walking, shows: readonly Locator[], gone: readonly Locator[]): Step {
  const filter = inPane(walking.page).getByRole("textbox", { exact: true, name: "Filter by name" });
  return { focused: filter, gone, keys: walking.cast.prefix, shows, typed: true };
}

function peopleToolbarSteps(walking: Walking): readonly Step[] {
  const shown = rows(walking);
  return [
    filterStep(walking, [shown.ada, shown.viewer], [shown.gone, shown.aide]),
    { focused: deactivatedChip(walking, false), keys: "Tab" },
    { focused: deactivatedChip(walking, true), keys: "Space", shows: [shown.gone] },
    { focused: deactivatedChip(walking, false), gone: [shown.gone], keys: "Enter" },
  ];
}

function peopleRowSteps(walking: Walking): readonly Step[] {
  const { cast, page } = walking;
  const shown = rows(walking);
  return [
    { focused: shown.ada, keys: "Tab" },
    { focused: shown.viewer, keys: "ArrowDown" },
    { focused: shown.ada, keys: "ArrowUp" },
    { focused: shown.ada, keys: "c", shows: [copied({ page, text: `@${cast.ada}` })] },
    { focused: choice(walking, { item: "View profile", of: cast.ada }), keys: "Shift+F10" },
    { focused: shown.ada, gone: [menuOf(walking, cast.ada)], keys: "Escape" },
  ];
}

function agentsToolbarSteps(walking: Walking): readonly Step[] {
  const shown = rows(walking);
  return [
    filterStep(walking, [shown.aide, shown.theirs], [shown.ada, shown.viewer]),
    { focused: agentsShown(walking, "All 2"), keys: "Tab" },
    { focused: agentsShown(walking, "Mine 1"), gone: [shown.theirs], keys: "ArrowRight", shows: [shown.aide] },
    { focused: agentsShown(walking, "All 2"), keys: "ArrowLeft", shows: [shown.theirs] },
    { focused: deactivatedChip(walking, false), keys: "Tab" },
  ];
}

function agentsRowSteps(walking: Walking): readonly Step[] {
  const { cast, page } = walking;
  const shown = rows(walking);
  return [
    { focused: shown.aide, keys: "Tab" },
    { focused: shown.theirs, keys: "ArrowDown" },
    { focused: shown.aide, keys: "ArrowUp" },
    { focused: choice(walking, { item: "View profile", of: cast.aide }), keys: "Shift+F10" },
    { focused: choice(walking, { item: "Copy name", of: cast.aide }), keys: "ArrowDown" },
    { focused: shown.aide, keys: "Enter", shows: [copied({ page, text: `@${cast.aide}` })] },
  ];
}

function profileSteps(walking: Walking): readonly Step[] {
  const { cast, page } = walking;
  const shown = rows(walking);
  const owned = inProfile(page).getByText(`Agent · owned by ${cast.viewer}`, { exact: true });
  return [
    { focused: choice(walking, { item: "View profile", of: cast.aide }), keys: "Shift+F10" },
    { focused: shown.aide, keys: "Enter", shows: [owned] },
    { focused: shown.aide, gone: [inProfile(page)], keys: "Escape" },
    { focused: shown.aide, keys: "Enter", shows: [owned] },
    { focused: inProfile(page).getByRole("link", { exact: true, name: "Close profile" }), keys: "Tab" },
    { focused: shown.aide, gone: [inProfile(page)], keys: "Enter" },
  ];
}

test("the People tab by keyboard alone: the filter field, Show deactivated, and a row's person actions", async ({
  page,
}) => {
  await copiesRecorded(page);
  const walking = { cast: await castOnPeople(page, "/#/people"), page };
  await inPane(page).getByRole("textbox", { exact: true, name: "Filter by name" }).focus();
  await walk({ page, steps: [...peopleToolbarSteps(walking), ...peopleRowSteps(walking)] });
});

test("the Agents tab by keyboard alone: the filter field, All and Mine, every row action and the profile", async ({
  page,
}) => {
  await copiesRecorded(page);
  const walking = { cast: await castOnPeople(page, "/#/agents"), page };
  await inPane(page).getByRole("textbox", { exact: true, name: "Filter by name" }).focus();
  await walk({ page, steps: [...agentsToolbarSteps(walking), ...agentsRowSteps(walking), ...profileSteps(walking)] });
});
