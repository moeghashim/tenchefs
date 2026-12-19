import { expect, it } from "vitest";
import type { MessageId } from "../../sdk/index.ts";
import { adminClient } from "./identities.ts";
import { inPane } from "./regions.ts";

import { openAt } from "./render.tsx";
import { screen } from "@testing-library/react";
import { watched } from "./watched.ts";

const horizontal = "x";
const vertical = "y";
const channel = "dashboards";

const series = [
  {
    name: "Open",
    points: [
      { [horizontal]: "Mon", [vertical]: -1 },
      { [horizontal]: "Tue", [vertical]: 3 },
    ],
  },
];
const dashboard = {
  blocks: [
    { label: "Open", type: "stat", value: 3 },
    { kind: "bar", series, type: "chart" },
    { kind: "line", series, type: "chart" },
    { items: [{ done: true, text: "Ship" }], type: "tasks" },
    { columns: ["Owner"], rows: [["Moe"]], type: "table" },
  ],
  title: "Sprint",
  version: 1,
};
const expectedCharts = 2;
async function openDashboard(id: MessageId): Promise<void> {
  const link = await inPane().findByRole("link", { name: "Sprint" });
  const hash = `#/plan/dashboards/${String(id)}`;

  expect(link.getAttribute("href")).toBe(hash);

  globalThis.location.hash = hash;
  const thread = await inPane().findByRole("link", { name: "Open thread" });

  expect(thread.getAttribute("href")).toBe(`#/channels/dashboards/threads/${String(id)}`);
  expect([
    inPane().getAllByRole("img").length,
    inPane().getByRole("table").textContent,
    screen.getByText("Ship").textContent,
  ]).toStrictEqual([expectedCharts, "OwnerMoe", "Ship"]);
}

async function updateDashboard(id: MessageId): Promise<void> {
  const client = adminClient();
  await client.createMessage({
    channel,
    data: { dashboard: { ...dashboard, title: "Next sprint" } },
    replyTo: id,
    text: "Update",
  });
  await screen.findByRole("heading", { name: "Next sprint" });
  await client.createMessage({ channel, data: { dashboard: { version: 2 } }, replyTo: id, text: "Bad update" });
  await screen.findByText(/version/u);

  expect(screen.getByRole("heading", { name: "Next sprint" })).toBeDefined();
}

it("lists a dashboard, opens its thread link and follows updates live", { timeout: 5000 }, async () => {
  expect.hasAssertions();

  const client = adminClient();
  await client.createChannel({ name: channel });
  const { message } = await client.createMessage({ channel, data: { dashboard }, text: "Sprint report" });
  const close = openAt({ client, hash: "#/plan/dashboards", live: watched(client).live });
  await openDashboard(message.id);
  await updateDashboard(message.id);
  close();
});
