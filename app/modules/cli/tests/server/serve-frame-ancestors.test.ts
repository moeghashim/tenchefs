import { answer, freshDatabasePath, runServe, startServe } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";
import { NodeServices } from "@effect/platform-node";
import { healthPath } from "../../../http/index.ts";
import { request } from "../../../http/client.ts";
import { secretsLive } from "../../../secrets/server.ts";

const EXIT_FAILURE = 1;
const HUB = "https://hub.example.ts.net:5300";
const REFUSED_VALUES = [
  "*",
  "https:",
  "https://*.example.ts.net",
  "https://hub.example.ts.net/tab",
  "'self'",
  `${HUB} 'self'`,
  "hub.example.ts.net",
  "ftp://hub.example.ts.net",
] as const;

it.effect.each(REFUSED_VALUES)("cookout board start refuses to start with COOKOUT_FRAME_ANCESTORS=%s", (value) =>
  Effect.gen(function* refusesFrameAncestors() {
    const database = yield* freshDatabasePath;
    const refused = yield* runServe({ database, env: { COOKOUT_FRAME_ANCESTORS: value } });

    expect(refused).toMatchObject({ exitCode: EXIT_FAILURE, stdout: "" });
    expect(refused.stderrJson).toMatchObject({ error: { code: "frame_ancestors_invalid" } });
    expect(refused.stderr).toContain(
      "COOKOUT_FRAME_ANCESTORS must be empty or a space-separated list of exact origins",
    );
  }).pipe(Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect(
  "cookout board start with COOKOUT_FRAME_ANCESTORS lets those origins frame it and sends no X-Frame-Options",
  () =>
    Effect.gen(function* servesFramed() {
      const database = yield* freshDatabasePath;
      const server = yield* startServe({
        database,
        env: { COOKOUT_FRAME_ANCESTORS: `  ${HUB}   http://localhost:5301 ` },
      });
      const health = yield* answer(() => request({ baseUrl: server.url, method: "GET", path: healthPath }));

      expect(health.headers.get("x-frame-options")).toBeNull();
      expect(health.headers.get("content-security-policy")).toContain(`; frame-ancestors ${HUB} http://localhost:5301`);
    }).pipe(Effect.scoped, Effect.provide([NodeServices.layer, secretsLive])),
);
