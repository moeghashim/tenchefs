import { expect, it } from "vitest";
import { httpApiReferenceGaps } from "../lib/http-api-reference.ts";

const routes = [
  { method: "GET", path: "/v1/health" },
  { method: "POST", path: "/v1/messages" },
  { method: "GET", path: "/v1/messages/:id/thread" },
];
const file = "docs/reference/http-api.md";

function entries(...routeNames: readonly string[]): string {
  return routeNames.map((route) => `### \`${route}\`\n\nText.\n`).join("\n");
}

it("passes a reference with one entry per route", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = entries("GET /v1/health", "POST /v1/messages", "GET /v1/messages/:id/thread");

  expect(httpApiReferenceGaps({ file, markdown, routes })).toStrictEqual([]);
});

it("names each route with no entry, each entry naming no route, and each repeated entry", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = `${entries("GET /v1/health", "GET /v1/health", "PUT /v1/messages", "GET /v1/messages/:id/thread")}\n### GET /v1/messages, not code\n`;

  expect(httpApiReferenceGaps({ file, markdown, routes })).toStrictEqual([
    `${file}: no entry for \`POST /v1/messages\``,
    `${file}: entry \`PUT /v1/messages\` names no route`,
    `${file}: more than one entry for \`GET /v1/health\``,
  ]);
});

it("reads no entry from a heading that isn't a method and a /v1/ path in code", { timeout: 1000 }, () => {
  expect.hasAssertions();

  const markdown = `${entries("GET /v1/health", "POST /v1/messages", "GET /v1/messages/:id/thread")}\n### \`cookout ack\`\n\n### Events\n`;

  expect(httpApiReferenceGaps({ file, markdown, routes })).toStrictEqual([]);
});
