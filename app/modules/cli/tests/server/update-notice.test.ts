import { Array as Arr, Effect, String as Str } from "effect";
import type { CliResult, CommandLineNeeds, ServiceHost, ServiceHostOptions } from "../../../testing/server.ts";
import type { Duration, Scope } from "effect";
import { commandLineServices, runCookout, serverAnswering, serviceHost } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";

type Env = Readonly<Record<string, string>>;

const NEWER = "99.0.0";
const NEWER_NEXT = "99.0.1-next-20261215124400";
const OLDER = "0.0.1";
const NOTICE = `cookout ${NEWER} is available: run cookout update`;
const NOWHERE = "http://127.0.0.1:1";
const A_DAY: Duration.Input = "1 day";
const linux: ServiceHostOptions = { installedWithNpm: true, platform: "linux" };

interface Given {
  readonly env?: Env;
  readonly registry: string;
}

function registryWith(tracks: Env): Effect.Effect<string, never, Scope.Scope> {
  return serverAnswering({ body: tracks });
}

function otherCommand(
  on: ServiceHost,
  { env = {}, registry }: Given,
): Effect.Effect<CliResult, never, CommandLineNeeds> {
  return runCookout({
    args: ["channel", "list"],
    env: { ...on.env, ...env, COOKOUT_URL: NOWHERE, NPM_CONFIG_REGISTRY: registry },
    updateNotices: true,
  });
}

function noticesIn(result: CliResult): readonly string[] {
  return Arr.filter(Str.split("\n")(result.stderr), Str.includes("is available"));
}

it.effect("other commands say on stderr when a newer version is out, at most once a day", () =>
  Effect.gen(function* dailyNotice() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ latest: NEWER });
    const first = yield* otherCommand(on, { registry });
    const again = yield* otherCommand(on, { registry });
    yield* TestClock.adjust(A_DAY);
    const nextDay = yield* otherCommand(on, { registry });

    expect(noticesIn(first)).toStrictEqual([NOTICE]);
    expect(first.stdout).not.toContain("is available");
    expect(noticesIn(again)).toStrictEqual([]);
    expect(noticesIn(nextDay)).toStrictEqual([NOTICE]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("a wake run never shows the new-version notice", () =>
  Effect.gen(function* wakeRun() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ latest: NEWER });
    const result = yield* otherCommand(on, { env: { COOKOUT_WAKE_RUN: "1" }, registry });

    expect(noticesIn(result)).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("no notice shows when the Release track has nothing newer", () =>
  Effect.gen(function* nothingNewer() {
    const on = yield* serviceHost(linux);
    const registry = yield* registryWith({ latest: OLDER });
    const result = yield* otherCommand(on, { registry });

    expect(noticesIn(result)).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the notice follows the Release track update --track set", () =>
  Effect.gen(function* noticeOnNext() {
    const on = yield* serviceHost(linux);
    const older = yield* registryWith({ latest: OLDER, next: OLDER });
    yield* runCookout({
      args: ["update", "--track", "next"],
      env: { ...on.env, NPM_CONFIG_REGISTRY: older },
      runnerHost: on.host,
    });
    const registry = yield* registryWith({ latest: OLDER, next: NEWER_NEXT });
    const result = yield* otherCommand(on, { registry });

    expect(noticesIn(result)).toStrictEqual([`cookout ${NEWER_NEXT} is available: run cookout update`]);
  }).pipe(Effect.provide(commandLineServices)),
);
