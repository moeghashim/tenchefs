import type { CliResult, CommandLineNeeds } from "../../../testing/server.ts";
import { TestCookout, answer, commandLineServices, runCookout, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { Effect } from "effect";

type Env = Readonly<Record<string, string>>;

interface Formats {
  readonly inHarness: CliResult;
  readonly onTerminal: CliResult;
  readonly piped: CliResult;
  readonly withJson: CliResult;
}

const ONE_AT_A_TIME = { concurrency: 1 } as const;
const EXIT_FAILURE = 1;
const EXIT_SUCCESS = 0;
const MISSING_THREAD = "999999999";
const IN_CLAUDE_CODE = { CLAUDECODE: "1", CLAUDE_CODE_SESSION_ID: "session-1202", COOKOUT_ALLOW_HUMAN: "1" };
const DEACTIVATION = "/example will stop replying until @example is reactivated.";

function inEachFormat(
  args: readonly string[],
  env: Env,
  after: Effect.Effect<unknown, never, CommandLineNeeds> = Effect.void,
): Effect.Effect<Formats, never, CommandLineNeeds> {
  function run(
    runEnv: Env,
    runArgs: readonly string[],
    stderrTerminal: boolean,
  ): Effect.Effect<CliResult, never, CommandLineNeeds> {
    return Effect.tap(runCookout({ args: runArgs, env: runEnv, stderrTerminal }), () => after);
  }
  return Effect.all(
    {
      inHarness: run({ ...env, ...IN_CLAUDE_CODE }, args, true),
      onTerminal: run(env, args, true),
      piped: run(env, args, false),
      withJson: run(env, [...args, "--json"], true),
    },
    ONE_AT_A_TIME,
  );
}

it.effect(
  "a refusal prints Error: <message> (<code>) on a terminal, and today's JSON when piped, in a harness or with --json",
  () =>
    Effect.gen(function* refusalFormats() {
      const cookout = yield* TestCookout;
      const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
      const { inHarness, onTerminal, piped, withJson } = yield* inEachFormat(["thread", "get", MISSING_THREAD], env);
      const json = { error: { code: "message_not_found", message: `There is no message ${MISSING_THREAD}.` } };

      expect(onTerminal).toMatchObject({
        exitCode: EXIT_FAILURE,
        stderr: `Error: There is no message ${MISSING_THREAD}. (message_not_found)`,
        stdout: "",
      });
      expect(piped).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: json, stdout: "" });
      expect([inHarness.stderr, withJson.stderr]).toStrictEqual([piped.stderr, piped.stderr]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);

it.effect("a usage error on a terminal says what was wrong and then the help, with real line breaks", () =>
  Effect.gen(function* usageFormats() {
    const { inHarness, onTerminal, piped, withJson } = yield* inEachFormat(["thread", "nope"], {});

    expect(onTerminal.exitCode).toBe(EXIT_FAILURE);
    expect(onTerminal.stderr).toMatch(/^ERROR\n {2}Unknown subcommand[\s\S]*\nUSAGE\n/u);
    expect(piped).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
    expect(piped.stderr).not.toContain("\n");
    expect([inHarness.stderr, withJson.stderr]).toStrictEqual([piped.stderr, piped.stderr]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect(
  "a warning prints Warning: <text> on a terminal, and today's JSON when piped, in a harness or with --json",
  () =>
    Effect.gen(function* warningFormats() {
      const cookout = yield* TestCookout;
      yield* answer(() =>
        cookout.client.addCommand({ name: "example", schema: { type: "object" }, url: "https://hooks.example.com/x" }),
      );
      const env = { COOKOUT_TOKEN: cookout.adminSession, COOKOUT_URL: cookout.url };
      const reactivate = runCookout({ args: ["identity", "reactivate", "example"], env });
      const { inHarness, onTerminal, piped, withJson } = yield* inEachFormat(
        ["identity", "deactivate", "example"],
        env,
        reactivate,
      );

      expect(onTerminal).toMatchObject({
        exitCode: EXIT_SUCCESS,
        stderr: `Warning: ${DEACTIVATION}`,
        stdoutJson: { identity: { deactivated: true, name: "example" } },
      });
      expect(piped).toMatchObject({ exitCode: EXIT_SUCCESS, stderrJson: { warning: DEACTIVATION } });
      expect([inHarness.stderr, withJson.stderr, withJson.stdout]).toStrictEqual([
        piped.stderr,
        piped.stderr,
        piped.stdout,
      ]);
    }).pipe(Effect.provide([testCookout(), commandLineServices])),
);
