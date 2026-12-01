import { chose, pressed } from "./menus.ts";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { inSettings } from "./regions.ts";

function rowNamed(label: string): HTMLElement {
  const header = inSettings().getByRole("rowheader", { name: (name) => name.startsWith(label) });
  return header.closest("tr") ?? header;
}

async function sessionRow(label: string): Promise<HTMLElement> {
  const row = await waitFor(() => rowNamed(label));
  return row;
}

interface RowShown {
  readonly cells: readonly (string | null)[];
  readonly times: readonly string[];
}

function shownIn(label: string): RowShown {
  const cells: (string | null)[] = [];
  const times: string[] = [];
  for (const cell of rowNamed(label).querySelectorAll("th, td")) {
    const title = cell.getAttribute("title");
    if (title === null) {
      cells.push(cell.textContent);
    } else {
      times.push(title);
    }
  }
  return { cells, times };
}

function sessionLabels(prefix: string): readonly string[] {
  const labels: string[] = [];
  for (const header of within(inSettings().getByRole("table", { name: "Sessions" })).getAllByRole("rowheader")) {
    if (header.textContent.includes(prefix)) {
      labels.push(header.textContent);
    }
  }
  return labels;
}

interface Sorted {
  readonly labels: readonly string[];
  readonly line: string;
}

async function sortedBySession(prefix: string): Promise<Sorted> {
  await sessionRow(`cookout CLI on ${prefix}-phone`);
  fireEvent.click(inSettings().getByRole("button", { name: "Session" }));
  return {
    labels: sessionLabels(prefix),
    line: inSettings().getByText(/^\d+ sessions? · /u).textContent,
  };
}

interface Choosing {
  readonly item: string;
  readonly label: string;
}

async function chosenFor({ item, label }: Choosing): Promise<void> {
  const row = await sessionRow(label);
  pressed(() => within(row).getByRole("button", { name: `Actions for ${label}` }));
  await chose(item);
}

function sortOf(column: string): string | null {
  return inSettings().getByRole("columnheader", { name: column }).getAttribute("aria-sort");
}

export { chosenFor, sessionLabels, sessionRow, shownIn, sortOf, sortedBySession };
