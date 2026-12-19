import { adminClient, agentShown, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { inPane, inProfile, inSidebar } from "./regions.ts";
import { profileOpened, viewOpened } from "./view-opened.ts";
import type { CookoutClient } from "../../sdk/index.ts";
import { testAgentDisplayName } from "../../testing/index.ts";

const DATE_LENGTH = 10;
const START = 0;
const HUMANS = 2;
const AGENTS = 2;
const NONE = 0;
const ONE = 1;
const TWO = 2;
const ONLY_IDENTITIES = ["listIdentities"] as const;

async function crewOf(prefix: string): Promise<CookoutClient> {
  const human = await newIdentity({ kind: "human", name: `${prefix}-human` });
  await newIdentity({ kind: "human", name: `${prefix}-boss` });
  await newIdentity({ kind: "agent", name: `${prefix}-bot`, owner: `${prefix}-human` });
  await newIdentity({ kind: "agent", name: `${prefix}-loner` });
  await adminClient().makeAdmin(`${prefix}-boss`);
  return human.client;
}

function identityList(): HTMLElement {
  return screen.getByRole("list", { name: "Identities" });
}

function rowTexts(): readonly string[] {
  const texts: string[] = [];
  for (const row of within(identityList()).queryAllByRole("link")) {
    texts.push(row.textContent);
  }
  return texts;
}

function filterBy(text: string): void {
  fireEvent.change(screen.getByRole("textbox", { name: "Filter by name" }), { target: { value: text } });
}

function kind(label: string): HTMLElement {
  return inPane().getByRole("radio", { name: (name) => name.startsWith(`${label} `) });
}

function kindText(label: string): string {
  const shown = kind(label).closest("label");
  if (shown === null) {
    return "";
  }
  return shown.textContent;
}

interface Filtering {
  readonly client: CookoutClient;
  readonly filter: string;
  readonly hash: string;
  readonly rows: number;
}

async function openFiltered({ client, filter, hash, rows }: Filtering): Promise<() => void> {
  const { close } = await viewOpened({ client, hash, waitingOn: ["listIdentities"] });
  filterBy(filter);
  await waitFor(() => {
    expect(rowTexts()).toHaveLength(rows);
  });
  return close;
}

async function profile(): Promise<HTMLElement> {
  const panel = await screen.findByRole("complementary", { name: "Profile" });
  return panel;
}

async function profileName(): Promise<string> {
  const heading = await inProfile().findByRole("heading", { level: 3 });
  return heading.textContent;
}

async function joinedOf(name: string): Promise<string> {
  const { identities } = await adminClient().listIdentities();
  for (const identity of identities) {
    if (identity.name === name) {
      return `joined ${identity.createdAt.slice(START, DATE_LENGTH)}`;
    }
  }
  return "never joined";
}

function controlsShown(): readonly number[] {
  return [
    inPane().queryAllByRole("radio").length,
    inPane().queryAllByRole("button", { name: "Create an agent" }).length,
  ];
}

function tabCurrent(label: string): string | null {
  const tabs = screen.getByRole("navigation", { name: "Members" });
  return within(tabs).getByRole("link", { name: label }).getAttribute("aria-current");
}

async function peopleControlsShown(): Promise<readonly number[]> {
  globalThis.location.hash = "#/people";
  await waitFor(() => {
    expect(tabCurrent("People")).toBe("page");
  });
  return controlsShown();
}

it("#/people lists the humans and #/agents the agents, each with its kind, its owner unless it is you, and tags", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const close = await openFiltered({
    client: await crewOf("web-people-list"),
    filter: "web-people-list",
    hash: "#/people",
    rows: HUMANS,
  });
  const people = [
    screen.getByRole("heading", { level: 1 }).textContent,
    screen.getByText(/^\d+ people$/u).textContent.endsWith(" people"),
    rowTexts(),
    inSidebar().getByRole("link", { name: "Members" }).getAttribute("aria-current"),
    tabCurrent("People"),
    tabCurrent("Agents"),
  ];
  globalThis.location.hash = "#/agents";
  await waitFor(() => {
    expect(tabCurrent("Agents")).toBe("page");
  });

  expect([people, rowTexts(), screen.getByText(/^\d+ agents$/u).textContent.endsWith(" agents")]).toStrictEqual([
    ["Members", true, ["web-people-list-bossadminHuman", "web-people-list-human(you)Human"], "page", "page", "false"],
    [
      `${agentShown("web-people-list-bot")}agentAgent`,
      `${agentShown("web-people-list-loner")}agentAgent · owned by admin`,
    ],
    true,
  ]);

  close();
});

it("agents has the All and Mine choice and Create an agent, counting what the name filter leaves, and People neither", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const close = await openFiltered({
    client: await crewOf("web-people-chips"),
    filter: "web-people-chips",
    hash: "#/agents",
    rows: AGENTS,
  });
  const counts = [kindText("All"), kindText("Mine"), kind("All").matches(":checked")];
  fireEvent.click(kind("Mine"));
  const mine = rowTexts();
  const onAgents = controlsShown();
  const onPeople = await peopleControlsShown();
  filterBy("web-people-chips-nobody");

  expect([counts, mine, onAgents, onPeople, screen.getByText("Nobody matches.").textContent]).toStrictEqual([
    ["All 2", "Mine 1", true],
    [`${agentShown("web-people-chips-bot")}agentAgent`],
    [TWO, ONE],
    [NONE, NONE],
    "Nobody matches.",
  ]);

  close();
});

it("following a row opens its profile beside its tab's list, highlighted, and closing it goes back to #/agents", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const close = await openFiltered({
    client: await crewOf("web-people-open"),
    filter: "web-people-open",
    hash: "#/agents",
    rows: AGENTS,
  });
  const aide = new RegExp(testAgentDisplayName("web-people-open-bot"), "u");
  fireEvent.click(within(identityList()).getByRole("link", { name: aide }));
  const panel = await profile();
  const opened = [
    globalThis.location.hash,
    within(panel).getByRole("heading", { level: 3 }).textContent,
    within(panel).getByText(/^Agent · owned by/u).textContent,
    within(panel).getByText(/^joined/u).textContent,
    within(identityList())
      .getByRole("link", { name: new RegExp(testAgentDisplayName("web-people-open-bot"), "u") })
      .getAttribute("aria-current"),
  ];
  fireEvent.click(within(panel).getByRole("link", { name: "Close profile" }));
  await waitFor(() => {
    expect(screen.queryByRole("complementary", { name: "Profile" })).toBeNull();
  });

  expect([opened, globalThis.location.hash]).toStrictEqual([
    [
      "#/people/web-people-open-bot",
      `${agentShown("web-people-open-bot")}agent`,
      "Agent · owned by web-people-open-human",
      await joinedOf("web-people-open-bot"),
      "page",
    ],
    "#/agents",
  ]);

  close();
});

it("a profile's address opens it, with the admin tag and display name, and an unknown name says so", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const human = await crewOf("web-people-link");
  await adminClient().setDisplayName("web-people-link-boss", "The Boss");
  const { close } = await profileOpened({ client: human, name: "web-people-link-boss", waitingOn: ONLY_IDENTITIES });
  const panel = await profile();
  const shown = [
    await profileName(),
    within(panel).getByText("The Boss").textContent,
    within(panel).getByText("Human").textContent,
  ];
  globalThis.location.hash = "#/people/web-people-link-nobody";
  const unknown = await inProfile().findByText("Unknown identity");

  expect([shown, unknown.textContent]).toStrictEqual([
    ["The Boss@web-people-link-bossadmin", "The Boss", "Human"],
    "Unknown identity",
  ]);

  close();
});

it("the sidebar's footer opens your own profile", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { answered, close } = await viewOpened({
    client: await crewOf("web-people-self"),
    hash: "#/",
    waitingOn: ["whoami"],
  });
  const nav = await screen.findByRole("navigation", { name: "Sidebar" });
  fireEvent.click(await within(nav).findByRole("link", { name: "web-people-self-human, Offline" }));
  await answered("listIdentities");
  const name = await inProfile().findByRole("heading", { level: 3 });

  expect([globalThis.location.hash, name.textContent]).toStrictEqual([
    "#/people/web-people-self-human",
    "web-people-self-human",
  ]);

  close();
});

it("a profile address with a name no identity could have says there is nothing here", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const { close } = await viewOpened({ client: adminClient(), hash: "#/people/Not_A_Name", waitingOn: ["whoami"] });

  const heading = await screen.findByRole("heading", { level: 1, name: "Nothing here" });

  expect(heading.textContent).toBe("Nothing here");

  close();
});

it("a non-admin sees no admin button, and nor does an admin on an agent's profile", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const asHuman = await profileOpened({
    client: await crewOf("web-people-nobutton"),
    name: "web-people-nobutton-boss",
    waitingOn: ONLY_IDENTITIES,
  });
  await profileName();
  const humanButtons = within(await profile()).queryAllByRole("button");
  asHuman.close();
  const asAdmin = await profileOpened({ client: adminClient(), name: "web-people-nobutton-loner" });
  await profileName();

  expect([humanButtons, within(await profile()).queryAllByRole("button", { name: /admin/u })]).toStrictEqual([[], []]);

  asAdmin.close();
});
