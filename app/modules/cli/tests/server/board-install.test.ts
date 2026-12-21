import { Array as Arr, Effect, FileSystem, Option, Path, String as Str } from "effect";
import type { CliResult, CommandLineNeeds, ServiceHost, ServiceHostOptions } from "../../../testing/server.ts";
import { commandLineServices, runCookout, serviceHost } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";

interface Platform {
  readonly file: readonly string[];
  readonly install: readonly string[];
  readonly name: string;
  readonly options: ServiceHostOptions;
  readonly uninstall: readonly string[];
}

interface Installed {
  readonly calls: readonly string[];
  readonly file: string;
  readonly on: ServiceHost;
  readonly result: CliResult;
  readonly text: string;
}

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const PERMISSIONS = 0o1000;
const PRIVATE_FILE = 0o600;
const UNIT = "cookout-board.service";
const PLIST_LABEL = "dev.cookout.board";
const NPM_PREFIX = "npm prefix -g";
const UNIT_FILE = [".config", "systemd", "user", UNIT];
const PUBLIC_URL = "https://cookout.example.com";
const SECRETS_KEY = "abababababababababababababababababababababababababababababababab";

function keyLine(text: string): Option.Option<string> {
  return Arr.findFirst(Str.split("\n")(text), Str.includes("COOKOUT_SECRETS_KEY"));
}

function unitFileOf(on: ServiceHost): string {
  return `${on.home}/${Arr.join(UNIT_FILE, "/")}`;
}

const linux: Platform = {
  file: UNIT_FILE,
  install: [
    NPM_PREFIX,
    "loginctl show-user 501 -p Linger",
    "loginctl enable-linger",
    "systemctl --user daemon-reload",
    `systemctl --user enable --now ${UNIT}`,
  ],
  name: "Linux",
  options: { osRelease: "6.8.0-45-generic\n", platform: "linux" },
  uninstall: [`systemctl --user disable --now ${UNIT}`, "systemctl --user daemon-reload"],
};

const macos: Platform = {
  file: ["Library", "LaunchAgents", `${PLIST_LABEL}.plist`],
  install: [NPM_PREFIX, `launchctl bootout gui/501/${PLIST_LABEL}`, "launchctl bootstrap gui/501 <file>"],
  name: "macOS",
  options: { platform: "darwin" },
  uninstall: [`launchctl bootout gui/501/${PLIST_LABEL}`],
};

function textOf(file: string): Effect.Effect<string, never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) => Effect.orElseSucceed(fs.readFileString(file), () => ""));
}

function installedOn(
  options: ServiceHostOptions,
  { args = [], file }: { readonly args?: readonly string[]; readonly file: readonly string[] },
): Effect.Effect<Installed, never, CommandLineNeeds | Scope.Scope> {
  return Effect.gen(function* installBoard() {
    const path = yield* Path.Path;
    const on = yield* serviceHost(options);
    const result = yield* runCookout({ args: ["board", "install", ...args], env: on.env, runnerHost: on.host });
    const serviceFile = path.join(on.home, ...file);
    const text = yield* textOf(serviceFile);
    const calls = yield* on.calls;
    return { calls, file: serviceFile, on, result, text };
  });
}

it.effect.each([linux, macos])(
  "on $name, board install writes a service that runs cookout board start, turns linger on and starts it",
  (platform: Platform) =>
    Effect.gen(function* install() {
      const { calls, file, on, result, text } = yield* installedOn(platform.options, { file: platform.file });

      expect(result).toMatchObject({ exitCode: EXIT_SUCCESS, stdoutJson: { file, installed: true } });
      expect(text).toContain("/opt/cookout/bin/cookout");
      expect(text).toContain(`${on.stateFolder}/board/cookout.db`);
      expect(calls).toStrictEqual(Arr.map(platform.install, Str.replace("<file>", file)));
    }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the board's systemd unit runs board start with the port, public URL, database and Release track", () =>
  Effect.gen(function* unitText() {
    const args = ["--port", "4100", "--public-url", PUBLIC_URL, "--track", "next"];
    const { on, result, text } = yield* installedOn(linux.options, { args, file: UNIT_FILE });

    expect(text).toContain(
      `ExecStart="/opt/node/bin/node" "/opt/cookout/bin/cookout" board start --port 4100 --db "${on.stateFolder}/board/cookout.db" --public-url "${PUBLIC_URL}"`,
    );
    expect(text).toContain('Environment="COOKOUT_RELEASE_TRACK=next"');
    expect(text).toContain(`StandardOutput=append:${on.stateFolder}/board.log`);
    expect(text).toContain("Description=cookout board");
    expect(result).toMatchObject({ stdoutJson: { database: `${on.stateFolder}/board/cookout.db`, track: "next" } });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the board's service says it was installed with board install, so the board updates in place", () =>
  Effect.gen(function* installedMarker() {
    const { text } = yield* installedOn(linux.options, { file: UNIT_FILE });

    expect(text).toContain('Environment="COOKOUT_BOARD_INSTALLED=true"');
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the board's launchd plist runs cookout board start at load and is kept alive", () =>
  Effect.gen(function* plistText() {
    const { text } = yield* installedOn(macos.options, { file: macos.file });

    expect(text).toContain(`<string>${PLIST_LABEL}</string>`);
    expect(text).toContain("<string>board</string>\n    <string>start</string>");
    expect(text).toContain("<key>COOKOUT_RELEASE_TRACK</key>\n    <string>latest</string>");
    expect(text).toContain("<key>RunAtLoad</key>\n  <true/>\n  <key>KeepAlive</key>\n  <true/>");
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("board install follows the latest Release track by default", () =>
  Effect.gen(function* defaultTrack() {
    const { result, text } = yield* installedOn(linux.options, { file: UNIT_FILE });

    expect(text).toContain('Environment="COOKOUT_RELEASE_TRACK=latest"');
    expect(result).toMatchObject({ stdoutJson: { track: "latest" } });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("board install refuses a Release track other than latest or next", () =>
  Effect.gen(function* badTrack() {
    const { calls, result } = yield* installedOn(linux.options, { args: ["--track", "beta"], file: UNIT_FILE });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "usage" } } });
    expect(calls).toStrictEqual([]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("board install prints the Caddy lines for HTTPS on the public URL's host", () =>
  Effect.gen(function* caddyLines() {
    const args = ["--port", "4100", "--public-url", PUBLIC_URL];
    const { result } = yield* installedOn(linux.options, { args, file: UNIT_FILE });

    expect(result).toMatchObject({
      stdoutJson: { caddy: ["cookout.example.com {", "  reverse_proxy localhost:4100", "}"] },
    });
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when npm's global folder isn't writable, board install says how to fix it and writes nothing", () =>
  Effect.gen(function* npmUnwritable() {
    const { calls, on, result, text } = yield* installedOn(
      { ...linux.options, npmFolderWritable: false },
      { file: UNIT_FILE },
    );

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "npm_folder_unwritable" } } });
    expect(result.stderr).toContain("npm config set prefix ~/.npm-global");
    expect(result.stderr).toContain(on.npmFolder);
    expect(text).toBe("");
    expect(calls).toStrictEqual([NPM_PREFIX]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("when npm prefix -g fails, board install fails naming it and writes nothing", () =>
  Effect.gen(function* npmPrefixFails() {
    const failing = { command: NPM_PREFIX, stderr: "npm: config is broken" };
    const { calls, result, text } = yield* installedOn({ ...linux.options, failing }, { file: UNIT_FILE });

    expect(result).toMatchObject({ exitCode: EXIT_FAILURE, stderrJson: { error: { code: "service_command_failed" } } });
    expect(result.stderr).toContain("npm: config is broken");
    expect(text).toBe("");
    expect(calls).toStrictEqual([NPM_PREFIX]);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the service file holds the secrets key, so only its user can read it, and the key is never printed", () =>
  Effect.gen(function* privateUnit() {
    const fs = yield* FileSystem.FileSystem;
    const on = yield* serviceHost(linux.options);
    const env = { ...on.env, COOKOUT_SECRETS_KEY: SECRETS_KEY };
    const result = yield* runCookout({ args: ["board", "install"], env, runnerHost: on.host });
    const text = yield* textOf(unitFileOf(on));
    const info = yield* Effect.orDie(fs.stat(unitFileOf(on)));

    expect(text).toContain(`Environment="COOKOUT_SECRETS_KEY=${SECRETS_KEY}"`);
    expect(info.mode % PERMISSIONS).toBe(PRIVATE_FILE);
    expect(result.stdout).not.toContain(SECRETS_KEY);
    expect(result.stderr).not.toContain(SECRETS_KEY);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect("installing the board again keeps the secrets key it made the first time", () =>
  Effect.gen(function* sameKey() {
    const on = yield* serviceHost(linux.options);
    const file = unitFileOf(on);
    yield* runCookout({ args: ["board", "install"], env: on.env, runnerHost: on.host });
    const first = yield* Effect.map(textOf(file), keyLine);
    yield* runCookout({ args: ["board", "install", "--port", "4200"], env: on.env, runnerHost: on.host });
    const second = yield* Effect.map(textOf(file), keyLine);

    expect(Option.isSome(first)).toBe(true);
    expect(second).toStrictEqual(first);
  }).pipe(Effect.provide(commandLineServices)),
);

it.effect.each([linux, macos])(
  "on $name, board uninstall stops and removes the service and keeps the board's data",
  (platform: Platform) =>
    Effect.gen(function* uninstall() {
      const fs = yield* FileSystem.FileSystem;
      const { calls, file, on } = yield* installedOn(platform.options, { file: platform.file });
      const result = yield* runCookout({ args: ["board", "uninstall"], env: on.env, runnerHost: on.host });
      const after = yield* on.calls;
      const fileLeft = yield* Effect.orDie(fs.exists(file));
      const keyLeft = yield* Effect.orDie(fs.exists(`${on.stateFolder}/board/secrets-key`));

      expect(result).toMatchObject({
        exitCode: EXIT_SUCCESS,
        stdoutJson: { file, kept: `${on.stateFolder}/board`, removed: true },
      });
      expect(fileLeft).toBe(false);
      expect(keyLeft).toBe(true);
      expect(Arr.drop(after, calls.length)).toStrictEqual(platform.uninstall);
    }).pipe(Effect.provide(commandLineServices)),
);

it.effect("the board's service and the runner's are two services that don't touch each other", () =>
  Effect.gen(function* twoServices() {
    const fs = yield* FileSystem.FileSystem;
    const on = yield* serviceHost(linux.options);
    yield* runCookout({ args: ["runner", "install"], env: on.env, runnerHost: on.host });
    yield* runCookout({ args: ["board", "install"], env: on.env, runnerHost: on.host });
    yield* runCookout({ args: ["board", "uninstall"], env: on.env, runnerHost: on.host });
    const runnerLeft = yield* Effect.orDie(fs.exists(`${on.home}/.config/systemd/user/cookout-runner.service`));

    expect(runnerLeft).toBe(true);
  }).pipe(Effect.provide(commandLineServices)),
);
