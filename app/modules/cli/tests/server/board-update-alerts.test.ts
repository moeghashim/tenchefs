import { Array as Arr, Effect, FileSystem, Path, Schedule, String as Str } from "effect";
import type { ServeProcess, SystemdRunStub } from "../../../testing/server.ts";
import { WebhookFake, webhookFake } from "../../../webhook-fake/server.ts";
import {
  answer,
  freshDatabasePath,
  freshStateFolder,
  refusal,
  startServe,
  stubSystemdRun,
} from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import { NodeServices } from "@effect/platform-node";
import type { Scope } from "effect";
import { TestClock } from "effect/testing";
import type { UpdateAlert } from "../../../sdk/index.ts";
import { secretsLive } from "../../../secrets/server.ts";
import { testClient } from "../../../testing/index.ts";

interface InstalledBoard {
  readonly database: string;
  readonly env: Readonly<Record<string, string>>;
  readonly state: string;
}

const NEWER = "99.0.0";
const FAILED = { failed: "rolled back", version: NEWER } as const;
const EXECUTABLE = 0o755;
const RECORDS: SystemdRunStub = {
  mode: EXECUTABLE,
  script: String.raw`#!/bin/sh
printf '%s\n' "$*" >> "$(dirname "$0")/../systemd-run.log"
`,
};
const SYSTEMD_RUN = /^--user --collect --quiet --unit=cookout-board-update (?:--setenv=\S+ )*-- \S+ \S+ board update/v;

type Needs = FileSystem.FileSystem | Path.Path | Scope.Scope;

const macosHost = {
  boot: { deviceFile: "", kernelStat: "", machine: "", pidNamespace: "" },
  osRelease: "",
  platform: "darwin",
  processes: "",
  uid: 501,
  wslConf: "",
};

const argvRecorder = Effect.gen(function* writeArgvRecorder() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const folder = yield* Effect.orDie(fs.makeTempDirectoryScoped({ prefix: "cookout-updater-" }));
  const script = path.join(folder, "updater.cjs");
  const text = 'require("node:fs").writeFileSync(__filename + ".log", process.argv.slice(2).join(" "));\n';
  yield* Effect.orDie(fs.writeFileString(script, text));
  return { log: `${script}.log`, script };
});

function written(text: string): boolean {
  return Str.isNonEmpty(text);
}

function recorded(fs: FileSystem.FileSystem, log: string): Effect.Effect<string> {
  const read: Effect.Effect<string> = Effect.orElseSucceed(fs.readFileString(log), () => "");
  return TestClock.withLive(Effect.repeat(read, { schedule: Schedule.spaced("20 millis"), until: written }));
}

function isUpdate(alert: object): alert is UpdateAlert {
  return "update" in alert;
}

function installedBoard(more: Readonly<Record<string, string>>): Effect.Effect<InstalledBoard, never, Needs> {
  return Effect.gen(function* makeInstalledBoard() {
    const database = yield* freshDatabasePath;
    const state = yield* freshStateFolder;
    const env = { ...more, COOKOUT_BOARD_INSTALLED: "true", COOKOUT_STATE_DIR: state, COOKOUT_UPDATE_CHECK: "false" };
    return { database, env, state };
  });
}

function failureLeftIn(state: string): Effect.Effect<string, never, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* leaveFailure() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const file = path.join(state, "board", "update-failed");
    yield* Effect.orDie(fs.makeDirectory(path.dirname(file), { recursive: true }));
    yield* Effect.orDie(fs.writeFileString(file, `${FAILED.version}\n${FAILED.failed}\n`));
    return file;
  });
}

interface Shown {
  readonly failed: UpdateAlert["update"]["failed"];
  readonly inPlace: boolean;
  readonly version: string;
}

function updateAlertsOf(server: ServeProcess, token: string): Effect.Effect<readonly Shown[]> {
  return Effect.map(
    answer(() => testClient({ env: {}, token, url: server.url }).inbox()),
    ({ alerts }) =>
      Arr.map(Arr.filter(alerts, isUpdate), ({ update }) => ({
        failed: update.failed,
        inPlace: update.inPlace,
        version: update.version,
      })),
  );
}

const boardWithUpdater = Effect.gen(function* startBoardWithUpdater() {
  const registry = yield* WebhookFake;
  yield* registry.answerWith({ latest: NEWER });
  const systemdRun = yield* stubSystemdRun(RECORDS);
  const path = `${systemdRun.bin}:/usr/bin:/bin`;
  const { database, env } = yield* installedBoard({ NPM_CONFIG_REGISTRY: registry.url, PATH: path });
  const server = yield* startServe({ database, env });
  return { database, server, systemdRun };
});

it.effect("a board installed with board install shows its admins the failure the updater left, once", () =>
  Effect.gen(function* failureShown() {
    const fs = yield* FileSystem.FileSystem;
    const { database, env, state } = yield* installedBoard({});
    const first = yield* startServe({ database, env });
    yield* first.stop;
    const file = yield* failureLeftIn(state);
    const second = yield* startServe({ database, env, redeemSetupLink: false });
    const alerts = yield* updateAlertsOf(second, first.adminSession);
    const left = yield* fs.exists(file);

    expect({ alerts, left }).toStrictEqual({ alerts: [{ ...FAILED, inPlace: true }], left: false });
  }).pipe(Effect.scoped, Effect.provide([NodeServices.layer, secretsLive])),
);

it.effect(
  "an admin's Update press on an installed board starts cookout board update as a systemd unit of its own",
  () =>
    Effect.gen(function* updaterStarted() {
      const { database, server, systemdRun } = yield* boardWithUpdater;
      const admin = testClient({ env: {}, token: server.adminSession, url: server.url });
      const started = yield* answer(() => admin.updateBoard());
      const [call = ""] = yield* systemdRun.calls;
      const { port } = new URL(server.url);

      expect(started).toMatchObject({ version: NEWER });
      expect(call).toMatch(SYSTEMD_RUN);
      expect(call).toContain(`--setenv=PATH`);
      expect(call).toContain(`board update --version ${NEWER} --port ${port} --db ${database}`);
    }).pipe(Effect.scoped, Effect.provide([NodeServices.layer, secretsLive, webhookFake])),
);

it.effect("an Update press whose updater can't be started is refused, and the board keeps running", () =>
  Effect.gen(function* updaterFails() {
    const registry = yield* WebhookFake;
    yield* registry.answerWith({ latest: NEWER });
    const systemdRun = yield* stubSystemdRun({
      mode: EXECUTABLE,
      script: "#!/bin/sh\necho 'Failed to start' >&2\nexit 1\n",
    });
    const path = `${systemdRun.bin}:/usr/bin:/bin`;
    const { database, env } = yield* installedBoard({ NPM_CONFIG_REGISTRY: registry.url, PATH: path });
    const server = yield* startServe({ database, env });
    const admin = testClient({ env: {}, token: server.adminSession, url: server.url });
    const refused = yield* refusal(() => admin.updateBoard());
    const health = yield* answer(admin.health);

    expect({ refused, status: health.status }).toMatchObject({
      refused: { code: "update_not_started", status: 503 },
      status: "ok",
    });
  }).pipe(Effect.scoped, Effect.provide([NodeServices.layer, secretsLive, webhookFake])),
);

it.effect("on macOS, an Update press starts cookout board update detached from the board's process", () =>
  Effect.gen(function* detachedOnMacos() {
    const fs = yield* FileSystem.FileSystem;
    const registry = yield* Effect.tap(WebhookFake, (fake) => fake.answerWith({ latest: NEWER }));
    const recorder = yield* argvRecorder;
    const { database, env } = yield* installedBoard({ NPM_CONFIG_REGISTRY: registry.url });
    const runnerHost = { ...macosHost, cookout: [process.execPath, recorder.script] };
    const server = yield* startServe({ database, env, runnerHost });
    const admin = testClient({ env: {}, token: server.adminSession, url: server.url });
    yield* answer(() => admin.updateBoard());
    const argv = yield* recorded(fs, recorder.log);

    expect(argv).toContain(`board update --version ${NEWER}`);
  }).pipe(Effect.scoped, Effect.provide([NodeServices.layer, secretsLive, webhookFake])),
);
