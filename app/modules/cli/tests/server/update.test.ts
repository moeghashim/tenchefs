import { Array as Arr, Effect, Fiber, Record as Rec, String as Str } from "effect";
import type { CliResult, CommandLineNeeds, ServiceHost, ServiceHostOptions } from "../../../testing/server.ts";
import {
  commandLineServices,
  runCookout,
  serverAnswering,
  serviceHost,
  silentServer,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import packageJson from "../../../../../package.json" with { type: "json" };

type Env = Readonly<Record<string, string>>;

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const NOT_FOUND = 404;
const NEWER = "99.0.0";
const NEWER_NEXT = "99.0.1-next-20261215124400";
const OLDER = "0.0.1";
const NPM_PREFIX = "npm prefix -g";
const BESIDE = `npm install --prefix <beside> @ai-hero/cookout@${NEWER}`;
const NOWHERE = "http://127.0.0.1:1";
const linux: ServiceHostOptions = { installedWithNpm: true, platform: "linux" };

interface Updated {
  readonly calls: readonly string[];
  readonly result: CliResult;
}

interface Given {
  readonly args?: readonly string[];
  readonly env?: Env;
  readonly registry: string;
}

function registryWith(tracks: Env): Effect.Effect<string, never, Scope.Scope> {
  return serverAnswering({ body: tracks });
}

function besideAsPlaceholder(call: string): string {
  return Str.replace(/--prefix \S+/u, "--prefix <beside>")(call);
}

function updateOn(
  on: ServiceHost,
  { args = [], env = on.env, registry }: Given,
): Effect.Effect<Updated, never, CommandLineNeeds> {
  return Effect.gen(function* runUpdate() {
    const before = yield* on.calls;
    const result = yield* runCookout({
      args: ["update", ...args],
      env: { ...env, NPM_CONFIG_REGISTRY: registry },
      runnerHost: on.host,
    });
    const calls = yield* on.calls;
    return { calls: Arr.map(Arr.drop(calls, before.length), besideAsPlaceholder), result };
  });
}

function updated(
  options: ServiceHostOptions,
  { args = [], tracks }: { readonly args?: readonly string[]; readonly tracks: Env },
): Effect.Effect<Updated, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* updateWithRegistry() {
    const on = yield* serviceHost(options);
    const registry = yield* registryWith(tracks);
    return yield* updateOn(on, { args, registry });
  });
}

it.effect("an update installs the newest version beside this one, checks it runs, then switches npm's install", () =>
  Effect.gen(function* update() {
    const { calls, result } = yield* updated(linux, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { from: packageJson.version, track: "latest", updated: true, version: NEWER },
    });
    expect(calls).toStrictEqual([NPM_PREFIX, BESIDE, `npm install -g @ai-hero/cookout@${NEWER}`]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when the new version's cookout --version fails, update keeps the old version", () =>
  Effect.gen(function* brokenDownload() {
    const { calls, result } = yield* updated({ ...linux, newVersion: "failsToRun" }, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_check_failed" } } });
    expect(result.stderr).toContain("Cannot find module");
    expect(calls).toStrictEqual([NPM_PREFIX, BESIDE]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when the new version has no cookout to run, update keeps the old version", () =>
  Effect.gen(function* noBinary() {
    const { calls, result } = yield* updated({ ...linux, newVersion: "doesNotRun" }, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_check_failed" } } });
    expect(result.stderr).toContain("didn't run");
    expect(calls).toStrictEqual([NPM_PREFIX, BESIDE]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when the new version says it is another version, update keeps the old version", () =>
  Effect.gen(function* wrongVersion() {
    const options: ServiceHostOptions = { ...linux, newVersion: "saysAnotherVersion" };
    const { calls, result } = yield* updated(options, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "update_check_failed" } } });
    expect(result.stderr).toContain("printed cookout v0.0.0");
    expect(calls).toStrictEqual([NPM_PREFIX, BESIDE]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when npm can't install the new version beside this one, update keeps the old version", () =>
  Effect.gen(function* notInstalled() {
    const options: ServiceHostOptions = { ...linux, newVersion: "doesNotInstall" };
    const { calls, result } = yield* updated(options, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "service_command_failed" } } });
    expect(result.stderr).toContain("404 Not Found");
    expect(calls).toStrictEqual([NPM_PREFIX, BESIDE]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("for a cookout not installed with npm i -g, update changes nothing and prints the command to run", () =>
  Effect.gen(function* notNpm() {
    const { calls, result } = yield* updated({ platform: "linux" }, { tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "not_an_npm_install" } } });
    expect(result.stderr).toContain(`npm i -g @ai-hero/cookout@${NEWER}`);
    expect(calls).toStrictEqual([NPM_PREFIX]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("with no newer version on its Release track, update installs nothing", () =>
  Effect.gen(function* upToDate() {
    const { calls, result } = yield* updated(linux, { tracks: { latest: OLDER } });

    expect(result).toMatchObject({
      exitCode: EXIT_SUCCESS,
      stdoutJson: { track: "latest", updated: false, version: packageJson.version },
    });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a prerelease of this very version is older than it, so update installs nothing", () =>
  Effect.gen(function* prereleaseOfThis() {
    const prerelease = `${packageJson.version}-next-20261215124400`;
    const { calls, result } = yield* updated(linux, { args: ["--track", "next"], tracks: { next: prerelease } });

    expect(result).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { track: "next", updated: false } });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a registry with no version on the Release track makes update fail as unreachable", () =>
  Effect.gen(function* noTrack() {
    const on = yield* serviceHost(linux);
    const registry = yield* serverAnswering({ status: NOT_FOUND, text: "Not found" });
    const { calls, result } = yield* updateOn(on, { registry });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "unreachable" } } });
    expect(result.stderr).toContain("answered 404 with no latest version");
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a registry that can't be reached makes update fail as unreachable", () =>
  Effect.gen(function* noRegistry() {
    const on = yield* serviceHost(linux);
    const { calls, result } = yield* updateOn(on, { registry: NOWHERE });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "unreachable" } } });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a registry that doesn't answer in 5 s makes update fail as unreachable", () =>
  Effect.gen(function* silentRegistry() {
    const on = yield* serviceHost(linux);
    const server = yield* silentServer();
    const running = yield* Effect.forkChild(updateOn(on, { registry: server.url }));
    yield* server.asked;
    yield* TestClock.adjust("5 seconds");
    const { result } = yield* Fiber.join(running);

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "unreachable" } } });
    expect(result.stderr).toContain("no answer in 5 s");
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("update --track next keeps following next on later updates", () =>
  Effect.gen(function* nextTrack() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ latest: OLDER, next: NEWER_NEXT });
    const first = yield* updateOn(on, { args: ["--track", "next"], registry });
    const later = yield* updateOn(on, { registry });

    expect(first.result).toMatchObject({ stdoutJson: { track: "next", updated: true, version: NEWER_NEXT } });
    expect(later.result).toMatchObject({ stdoutJson: { track: "next", updated: true, version: NEWER_NEXT } });
    expect(later.calls).toContain(`npm install -g @ai-hero/cookout@${NEWER_NEXT}`);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("with no config folder, update follows latest and can't keep a Release track", () =>
  Effect.gen(function* noConfigFolder() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ latest: OLDER, next: NEWER_NEXT });
    const env = Rec.remove(on.env, "HOME");
    const plain = yield* updateOn(on, { env, registry });
    const next = yield* updateOn(on, { args: ["--track", "next"], env, registry });

    expect(plain.result).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { track: "latest", updated: false } });
    expect(next.result).toMatchObject({ stderrJson: { error: { code: "config_folder_missing" } } });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("update --track fails when the config folder can't be made", () =>
  Effect.gen(function* unwritableFolder() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ next: NEWER_NEXT });
    const env = { ...on.env, XDG_CONFIG_HOME: "/dev/null/config" };
    const { calls, result } = yield* updateOn(on, { args: ["--track", "next"], env, registry });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "cli_error" } } });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("update refuses a Release track other than latest or next", () =>
  Effect.gen(function* badTrack() {
    const { calls, result } = yield* updated(linux, { args: ["--track", "beta"], tracks: { latest: NEWER } });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);
