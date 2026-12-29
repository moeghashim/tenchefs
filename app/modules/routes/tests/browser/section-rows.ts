import type { Locator, Page } from "@playwright/test";
import { adminClient, newIdentity } from "./people.ts";
import type { Person } from "./people.ts";
import { inSidebar } from "./regions.ts";

interface Reading {
  readonly channel: string;
  readonly other: string;
  readonly reader: Person;
}

interface Naming {
  readonly name: string;
  readonly page: Page;
}

interface Listed {
  readonly channel: string;
  readonly list: string;
  readonly page: Page;
}

async function readerOf(prefix: string): Promise<Reading> {
  const [channel, other] = [`${prefix}-a`, `${prefix}-b`] as const;
  await adminClient().createChannel({ name: channel });
  await adminClient().createChannel({ name: other });
  const reader = await newIdentity({ kind: "human", name: `${prefix}-reader` });
  return { channel, other, reader };
}

function header({ name, page }: Naming): Locator {
  return inSidebar(page).getByRole("button", { exact: true, name });
}

function channelIn({ channel, list, page }: Listed): Locator {
  return inSidebar(page).getByRole("list", { exact: true, name: list }).getByText(`#${channel}`, { exact: true });
}

export { type Listed, type Naming, type Reading, channelIn, header, readerOf };
