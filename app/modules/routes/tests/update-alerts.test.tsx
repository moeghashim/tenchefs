import type { CookoutClient, InboxAlert, UpdateAlert, UpdateAlertRelease } from "../../sdk/index.ts";
import { expect, it } from "vitest";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { inPane } from "./regions.ts";
import { newIdentity } from "./identities.ts";
import { openAt } from "./render.tsx";
import { watched } from "./watched.ts";

const ALERT_ID = 900_001;
const ONE_PRESS = 1;
const POSTGRES_BACKUP_WARNING =
  "This board keeps its data in Postgres, which it can't back up: take your own backup of the database first.";

function isUpdateAlert(value: unknown): value is UpdateAlert {
  return typeof value === "object" && value !== null && "update" in value;
}

function updateAlert(
  database: UpdateAlertRelease["database"],
  more: Partial<Pick<UpdateAlertRelease, "failed" | "inPlace">> = {},
): UpdateAlert {
  const alert: unknown = {
    id: ALERT_ID,
    raisedAt: "2026-01-01T00:00:00.000Z",
    read: false,
    update: {
      command: "npm i -g @ai-hero/cookout@0.24.0",
      database,
      inPlace: false,
      ...more,
      running: "0.23.5",
      track: "latest",
      version: "0.24.0",
      whatsNew: "https://github.com/mattpocock/cookout/blob/main/CHANGELOG.md#0240",
    },
  };
  if (!isUpdateAlert(alert)) {
    throw new Error("Not an update alert");
  }
  return alert;
}

function withUpdate(owner: CookoutClient, alert: InboxAlert): CookoutClient {
  return {
    ...owner,
    inbox: async () => {
      const inbox = await owner.inbox();
      return { ...inbox, alerts: [...inbox.alerts, alert] };
    },
  };
}

interface Shown {
  readonly text: boolean;
  readonly button: boolean;
  readonly command: boolean;
  readonly whatsNew: string | null;
  readonly warning: boolean;
}

async function shownUpdate(owner: CookoutClient, alert: InboxAlert): Promise<Shown> {
  const { live, stream } = watched(owner);
  const unmount = openAt({ client: withUpdate(owner, alert), hash: "#/inbox", live });
  const events = await stream;
  const alerts = within(await inPane().findByRole("list", { name: "Alerts" }));
  const text = await alerts.findByText("cookout 0.24.0 is available (you run 0.23.5)");
  const shown = {
    button: alerts.queryByRole("button", { name: "Update" }) !== null,
    command: alerts.queryByText("Update with npm i -g @ai-hero/cookout@0.24.0", { exact: true }) !== null,
    text: text.isConnected,
    warning: alerts.queryByText(POSTGRES_BACKUP_WARNING, { exact: true }) !== null,
    whatsNew: alerts.getByRole("link", { name: "What's new" }).getAttribute("href"),
  };
  unmount();
  await events.close();
  return shown;
}

it("an update alert says which version is available, links what's new and shows the command that updates", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const owner = await newIdentity({ kind: "human", name: "web-update-alert" });

  await expect(shownUpdate(owner.client, updateAlert("sqlite"))).resolves.toStrictEqual({
    button: false,
    command: true,
    text: true,
    warning: false,
    whatsNew: "https://github.com/mattpocock/cookout/blob/main/CHANGELOG.md#0240",
  });
});

it("an update alert on a Postgres board warns to take a backup of the database first", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const owner = await newIdentity({ kind: "human", name: "web-update-postgres" });

  await expect(shownUpdate(owner.client, updateAlert("postgres"))).resolves.toMatchObject({ warning: true });
});

it("an update alert on a board installed with board install shows the Update button, not the command", {
  timeout: 5000,
}, async () => {
  expect.hasAssertions();

  const owner = await newIdentity({ kind: "human", name: "web-update-in-place" });

  await expect(shownUpdate(owner.client, updateAlert("sqlite", { inPlace: true }))).resolves.toMatchObject({
    button: true,
    command: false,
  });
});

function counting(client: CookoutClient, onPress: () => void): CookoutClient {
  return {
    ...client,
    updateBoard: async () => {
      onPress();
      const started = await Promise.resolve({ running: "0.23.5", version: "0.24.0" });
      return started;
    },
  };
}

async function openedInbox(client: CookoutClient, watching: CookoutClient): Promise<() => Promise<void>> {
  const { live, stream } = watched(watching);
  const unmount = openAt({ client, hash: "#/inbox", live });
  const events = await stream;
  return async () => {
    unmount();
    await events.close();
  };
}

async function shownAlerts(): Promise<HTMLElement> {
  const list = await inPane().findByRole("list", { name: "Alerts" });
  return list;
}

it("pressing an update alert's Update button asks the board to update itself", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const owner = await newIdentity({ kind: "human", name: "web-update-press" });
  let presses = 0;
  const client = counting(withUpdate(owner.client, updateAlert("sqlite", { inPlace: true })), () => {
    presses += ONE_PRESS;
  });
  const close = await openedInbox(client, owner.client);
  fireEvent.click(await within(await shownAlerts()).findByRole("button", { name: "Update" }));
  await waitFor(() => {
    expect(presses).toBe(ONE_PRESS);
  });
  await close();
});

const failures = [
  {
    failed: "rolled back",
    line: "cookout 0.24.0 didn't come up, so the board went back to 0.23.5 and its data from before the update",
  },
  {
    failed: "migrated",
    line:
      "cookout 0.24.0 didn't come up after changing the database, so the board stays on it: restore the database " +
      "from your own backup",
  },
] as const;

it.each(failures)(
  "a failed update's alert says it $failed, with no Update button",
  { timeout: 5000 },
  async ({ failed, line }) => {
    expect.hasAssertions();

    const owner = await newIdentity({ kind: "human", name: `web-update-${failed.replace(" ", "-")}` });
    const alert = updateAlert("sqlite", { failed, inPlace: true });
    const close = await openedInbox(withUpdate(owner.client, alert), owner.client);
    const alerts = within(await shownAlerts());
    const text = await alerts.findByText(line);
    const shown = { button: alerts.queryByRole("button", { name: "Update" }), shown: text.isConnected };
    await close();

    expect(shown).toStrictEqual({ button: null, shown: true });
  },
);
