import { Effect, FileSystem } from "effect";
import { commandLineServices, runCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";

const monitorGuide = "https://github.com/mattpocock/cookout/blob/main/docs/guides/watch-with-monitor.md";

const monitorInvocation =
  'Monitor({ command: "cookout watch", description: "cookout inbox for <identity>", timeout_ms: 1800000 })';

it.effect("cookout help monitor prints the exact Monitor invocation and exits 0", () =>
  Effect.gen(function* helpMonitor() {
    const result = yield* runCookout({ args: ["help", "monitor"], env: {} });

    expect(result).toMatchObject({ exitCode: 0, stderr: "" });
    expect(result.stdout).toContain(monitorInvocation);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the Monitor Guide starts the Monitor as cookout help monitor does, and help monitor names the Guide", () =>
  Effect.gen(function* guideMatches() {
    const fs = yield* FileSystem.FileSystem;
    const guide = yield* fs.readFileString("docs/guides/watch-with-monitor.md");
    const result = yield* runCookout({ args: ["help", "monitor"], env: {} });

    expect(guide).toContain(monitorInvocation);
    expect(result.stdout).toContain(monitorGuide);
  }).pipe(Effect.provide(commandLineServices)),
);
