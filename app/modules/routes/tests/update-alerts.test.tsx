import type { CookoutClient, InboxAlert, UpdateAlert, UpdateAlertRelease } from "../../sdk/index.ts";
import { expect, it } from "vitest";
import { inPane } from "./regions.ts";
import { newIdentity } from "./identities.ts";
import { openAt } from "./render.tsx";
import { postgresBackupWarning } from "../../releases/index.ts";
import { watched } from "./watched.ts";
import { within } from "@testing-library/react";

const ALERT_ID = 900_001;

function isUpdateAlert(value: unknown): value is UpdateAlert {
  return typeof value === "object" && value !== null && "update" in value;
}

function updateAlert(database: UpdateAlertRelease["database"]): UpdateAlert {
  const alert: unknown = {
    id: ALERT_ID,
    raisedAt: "2026-01-01T00:00:00.000Z",
    read: false,
    update: {
      command: "npm i -g @ai-hero/cookout@0.24.0",
      database,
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
    command: alerts.queryByText("Update with npm i -g @ai-hero/cookout@0.24.0", { exact: true }) !== null,
    text: text.isConnected,
    warning: alerts.queryByText(postgresBackupWarning, { exact: true }) !== null,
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
