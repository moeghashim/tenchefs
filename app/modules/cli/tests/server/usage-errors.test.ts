import { commandLineServices, runCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

const EXIT_FAILURE = 1;

it.effect("the CLI refuses --data that isn't JSON with a usage error", () =>
  Effect.gen(function* badData() {
    const result = yield* runCookout({
      args: ["message", "post", "grill", "hi", "--data", "{nope"],
      env: { COOKOUT_URL: "http://127.0.0.1:1" },
    });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the CLI refuses a message ID that isn't a positive whole number with a usage error", () =>
  Effect.gen(function* badMessageId() {
    const result = yield* runCookout({ args: ["thread", "get", "0"], env: { COOKOUT_URL: "http://127.0.0.1:1" } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the CLI refuses an unknown command with a usage error", () =>
  Effect.gen(function* unknownCommand() {
    const result = yield* runCookout({ args: ["identity", "explode"], env: { COOKOUT_URL: "http://127.0.0.1:1" } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
  }).pipe(Effect.provide(commandLineServices)),
);
