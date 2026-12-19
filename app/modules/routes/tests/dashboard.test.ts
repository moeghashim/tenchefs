import { expect, it } from "vitest";
import { latestDashboard } from "../../../../plan/src/dashboards/latest.ts";
import { parseDashboard } from "../../../../plan/src/dashboards/spec.ts";

const horizontal = "x";
const vertical = "y";
const maximum = 120;
const tooLong = 121;
const longTask = 501;
const longDescription = 1001;
const first = 1;
const second = 2;
const stat = { label: "Open", type: "stat", value: 2 };
const series = { name: "A", points: [{ [horizontal]: "Mon", [vertical]: 1 }] };
const chart = { kind: "line", series: [series], type: "chart" };
const table = { columns: ["Open"], rows: [[second]], type: "table" };
const item = { done: false, text: "Ship" };
const tasks = { items: [item], type: "tasks" };
const dashboard = { blocks: [stat, chart, table, tasks], title: "Work", version: 1 };
const data = { dashboard };
const starter = { author: { name: "moe" }, createdAt: "today", data };
const update = { ...starter, createdAt: "later", data: { dashboard: { ...dashboard, title: "Updated" } } };

it("accepts all four blocks and the largest allowed dashboard", { timeout: 5000 }, () => {
  expect.hasAssertions();
  expect(parseDashboard(data)).toStrictEqual({ dashboard });
  expect(
    parseDashboard({
      dashboard: { ...dashboard, blocks: Array.from({ length: 24 }, () => stat), title: "x".repeat(maximum) },
    }).dashboard,
  ).toBeDefined();
});

const cases = [
  { title: "" },
  { title: "x".repeat(tooLong) },
  { description: "x".repeat(longDescription) },
  { blocks: [] },
  { blocks: Array.from({ length: 25 }, () => stat) },
  { version: 2 },
  { blocks: [{ type: "video" }] },
  { blocks: [{ ...chart, series: Array.from({ length: 7 }, () => series) }] },
  {
    blocks: [
      {
        ...chart,
        series: [{ ...series, points: Array.from({ length: 201 }, () => ({ [horizontal]: "a", [vertical]: 1 })) }],
      },
    ],
  },
  { blocks: [{ ...table, columns: Array.from({ length: 13 }, () => "A"), rows: [] }] },
  { blocks: [{ ...table, rows: Array.from({ length: 201 }, () => [first]) }] },
  { blocks: [{ ...table, rows: [[first, second]] }] },
  { blocks: [{ ...tasks, items: Array.from({ length: 101 }, () => item) }] },
  { blocks: [{ ...stat, label: "x".repeat(tooLong) }] },
  { blocks: [{ ...tasks, items: [{ ...item, text: "x".repeat(longTask) }] }] },
] as const;

it.each(cases)("rejects an invalid dashboard #%#", { timeout: 5000 }, (fields: Readonly<Record<string, unknown>>) => {
  expect.hasAssertions();
  expect(parseDashboard({ dashboard: { ...dashboard, ...fields } }).reason).toBeDefined();
});

it("keeps the newest valid starter post and explains a later rejection", { timeout: 5000 }, () => {
  expect.hasAssertions();

  const invalid = { ...starter, data: { dashboard: { ...dashboard, version: 3 } } };
  const other = { ...starter, author: { name: "someone" } };
  const current = latestDashboard({ parent: starter, replies: [update, invalid, other] });

  expect(current).toMatchObject({
    createdAt: "later",
    dashboard: { title: "Updated" },
    reason: "Only dashboard version 1 is supported.",
  });
  expect(latestDashboard({ parent: invalid, replies: [other] })).toBeNull();
  expect(latestDashboard({ parent: starter, replies: [other] })).toMatchObject({ dashboard: { title: "Work" } });
  expect(latestDashboard({ parent: invalid, replies: [update] })).toMatchObject({ reason: null });
});
