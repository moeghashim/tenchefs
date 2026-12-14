import { adminClient, newIdentity } from "./identities.ts";
import { expect, it } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { createTestAgent } from "../../testing/index.ts";
import { inPane } from "./regions.ts";
import { openAt } from "./render.tsx";

const ONE_ROW = 1;

function chipText(label: string): string {
  const shown = inPane()
    .getByRole("radio", { name: (name) => name.startsWith(`${label} `) })
    .closest("label");
  if (shown === null) {
    return "";
  }
  return shown.textContent;
}

async function filteredTo(text: string): Promise<readonly string[]> {
  fireEvent.change(screen.getByRole("textbox", { name: "Filter by name" }), { target: { value: text } });
  const rows = await waitFor(() => {
    const links = within(screen.getByRole("list", { name: "Identities" })).getAllByRole("link");

    expect(links).toHaveLength(ONE_ROW);

    return links;
  });
  const texts: string[] = [];
  for (const row of rows) {
    texts.push(row.textContent);
  }
  return texts;
}

async function agentsChosen(text: string): Promise<readonly string[]> {
  globalThis.location.hash = "#/agents";
  await screen.findByRole("radiogroup", { name: "Agents shown" });
  return [...(await filteredTo(text)), chipText("All"), chipText("Mine")];
}

it("the name filter matches part of a display name in any case, or of owner/name, and the Agents shown choice counts it", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const human = await newIdentity({ kind: "human", name: "web-people-filter-human" });
  await newIdentity({ kind: "human", name: "web-people-filter-boss" });
  await adminClient().setDisplayName("web-people-filter-boss", "Ada Web-People-Filter Lovelace");
  await createTestAgent({
    by: adminClient(),
    keyBy: human.client,
    name: "web-people-filter-human/scout",
    owner: "web-people-filter-human",
  });
  const close = openAt({ client: human.client, hash: "#/people" });
  await screen.findByRole("list", { name: "Identities" });
  const person = await filteredTo("ada web-PEOPLE-filter");

  expect([person, await agentsChosen("Filter-Human/Sc")]).toStrictEqual([
    [expect.stringContaining("web-people-filter-boss")],
    [expect.stringContaining("web-people-filter-human/scout"), "All 1", "Mine 1"],
  ]);

  close();
});
