import { Array as Arr, Boolean as Bool, Effect, FileSystem, Option, Path, String as Str } from "effect";
import type { Scope } from "effect";
import type { ServeLayers } from "../../../cli/server.ts";

interface Failing {
  readonly command: string;
  readonly stderr: string;
}

type NewVersion = "doesNotInstall" | "doesNotRun" | "failsToRun" | "runs" | "saysAnotherVersion";

interface ServiceHostOptions {
  readonly failing?: Failing;
  readonly installedWithNpm?: boolean;
  readonly linger?: boolean;
  readonly newVersion?: NewVersion;
  readonly npmFolderWritable?: boolean;
  readonly osRelease?: string;
  readonly platform: string;
  readonly wslConf?: string;
}

type RunnerHost = NonNullable<ServeLayers["runnerHost"]>;

interface ServiceHost {
  readonly calls: Effect.Effect<readonly string[]>;
  readonly folder: string;
  readonly env: { readonly COOKOUT_STATE_DIR: string; readonly HOME: string; readonly PATH: string };
  readonly home: string;
  readonly host: RunnerHost;
  readonly npmFolder: string;
  readonly stateFolder: string;
}

interface Folders {
  readonly bin: string;
  readonly log: string;
  readonly npmPrefix: string;
  readonly root: string;
}

type Needs = FileSystem.FileSystem | Path.Path | Scope.Scope;

const EXECUTABLE = 0o755;
const PRIVATE_FOLDER = 0o700;
const TEST_UID = 501;
const SERVICE_COMMANDS = ["launchctl", "loginctl", "npm", "systemctl"] as const;
const WRITABLE_BY_ALL = 0o777;
const WRITABLE_BY_NONE = 0o555;
const NODE = "/opt/node/bin/node";
const COOKOUT_ARGV = [NODE, "/opt/cookout/bin/cookout"];

const NEW_VERSION_BINS: Readonly<Record<NewVersion, string>> = {
  doesNotInstall: "",
  doesNotRun: "",
  failsToRun: "echo 'Error: Cannot find module' >&2; exit 1",
  runs: "echo cookout v$(echo $4 | sed 's/.*@//')",
  saysAnotherVersion: "echo cookout v0.0.0",
};

function installBeside(options: ServiceHostOptions): string {
  const bin = '"$3/node_modules/.bin"';
  const newVersion = options.newVersion ?? "runs";
  const installs = `if [ "$1" = install ] && [ "$2" = --prefix ]; then`;
  if (newVersion === "doesNotInstall") {
    return `${installs} echo 'npm error 404 Not Found' >&2; exit 1; fi\n`;
  }
  if (newVersion === "doesNotRun") {
    return `${installs} mkdir -p ${bin}; fi\n`;
  }
  return (
    `${installs} mkdir -p ${bin}; ` +
    `printf '#!/bin/sh\\n%s\\n' "${NEW_VERSION_BINS[newVersion]}" > ${bin}/cookout; chmod +x ${bin}/cookout; fi\n`
  );
}

const ROOT = 'root="$(dirname "$0")/.."';
const BOARD_ANSWERS: Readonly<Record<string, string>> = {
  launchctl: `${ROOT}; case "$1" in bootstrap) cp "$root/installed" "$root/running";; bootout) rm -f "$root/running";; esac 2>/dev/null; true\n`,
  npm: `${ROOT}; if [ "$1" = install ] && [ "$2" = -g ]; then echo "\${3##*@}" > "$root/installed"; fi\n`,
  systemctl: `${ROOT}; case "$2" in restart) cp "$root/installed" "$root/running";; stop) rm -f "$root/running";; esac 2>/dev/null; true\n`,
};

function lingerAnswer(command: string, options: ServiceHostOptions, npmPrefix: string): string {
  const board = BOARD_ANSWERS[command] ?? "";
  if (command === "npm") {
    return `if [ "$1" = prefix ]; then echo '${npmPrefix}'; fi\n${installBeside(options)}${board}`;
  }
  if (command !== "loginctl") {
    return board;
  }
  let linger = "no";
  if (options.linger === true) {
    linger = "yes";
  }
  return `if [ "$1" = show-user ]; then echo 'Linger=${linger}'; fi\n`;
}

function fakeScript(
  command: string,
  {
    log,
    npmPrefix,
    options,
  }: { readonly log: string; readonly npmPrefix: string; readonly options: ServiceHostOptions },
): string {
  const record = `#!/bin/sh\necho "${command} $*" >> '${log}'\n`;
  const answered = `${record}${lingerAnswer(command, options, npmPrefix)}`;
  return Option.match(
    Option.filter(Option.fromNullishOr(options.failing), (fails) => Str.startsWith(command)(fails.command)),
    {
      onNone: () => answered,
      onSome: (fails) =>
        `${answered}case "${command} $*" in '${fails.command}'*) echo '${fails.stderr}' >&2; exit 1;; esac\n`,
    },
  );
}

function writeIfGiven(file: string, text: string | undefined): Effect.Effect<void, never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) =>
    Option.match(Option.fromNullishOr(text), {
      onNone: () => Effect.void,
      onSome: (value) => Effect.orDie(fs.writeFileString(file, value)),
    }),
  );
}

const folders: Effect.Effect<Folders, never, Needs> = Effect.gen(function* makeFolders() {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const root = yield* Effect.orDie(fs.makeTempDirectoryScoped({ prefix: "cookout-service-" }));
  const bin = path.join(root, "bin");
  const log = path.join(root, "calls.log");
  const npmPrefix = path.join(root, "npm-global");
  yield* Effect.orDie(fs.makeDirectory(bin, { recursive: true }));
  yield* Effect.orDie(fs.makeDirectory(path.join(npmPrefix, "lib", "node_modules"), { recursive: true }));
  yield* Effect.orDie(fs.writeFileString(log, ""));
  return { bin, log, npmPrefix, root };
});

function fakeCommands(made: Folders, options: ServiceHostOptions): Effect.Effect<void, never, Needs> {
  return Effect.gen(function* writeFakeCommands() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.forEach(
      SERVICE_COMMANDS,
      (command) =>
        Effect.orDie(
          fs.writeFileString(
            path.join(made.bin, command),
            fakeScript(command, { log: made.log, npmPrefix: made.npmPrefix, options }),
            {
              mode: EXECUTABLE,
            },
          ),
        ),
      { concurrency: 1, discard: true },
    );
  });
}

function npmBin(made: Folders): Effect.Effect<string, never, Path.Path> {
  return Effect.map(Path.Path, (path) => path.join(made.npmPrefix, "bin", "cookout"));
}

function installedCookout(made: Folders, options: ServiceHostOptions): Effect.Effect<void, never, Needs> {
  return Effect.gen(function* installWithNpm() {
    if (options.installedWithNpm !== true) {
      return;
    }
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const dist = path.join(made.npmPrefix, "lib", "node_modules", "@ai-hero", "cookout", "dist");
    const link = yield* npmBin(made);
    yield* Effect.orDie(fs.makeDirectory(dist, { recursive: true }));
    yield* Effect.orDie(fs.writeFileString(path.join(dist, "main.js"), ""));
    yield* Effect.orDie(fs.makeDirectory(path.dirname(link), { recursive: true }));
    yield* Effect.orDie(fs.symlink(path.join(dist, "main.js"), link));
  });
}

function fakeTools(made: Folders, options: ServiceHostOptions): Effect.Effect<string, never, Needs> {
  return Effect.gen(function* writeFakeTools() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* fakeCommands(made, options);
    const folder = path.join(made.npmPrefix, "lib", "node_modules");
    yield* installedCookout(made, options);
    const mode = Bool.match(options.npmFolderWritable ?? true, {
      onFalse: () => WRITABLE_BY_NONE,
      onTrue: () => WRITABLE_BY_ALL,
    });
    yield* Effect.orDie(fs.chmod(folder, mode));
    return folder;
  });
}

function callsIn(log: string): Effect.Effect<readonly string[], never, FileSystem.FileSystem> {
  return Effect.flatMap(FileSystem.FileSystem, (fs) =>
    Effect.map(Effect.orDie(fs.readFileString(log)), (text) => Arr.filter(Str.split("\n")(text), Str.isNonEmpty)),
  );
}

function hostOn(made: Folders, options: ServiceHostOptions): Effect.Effect<RunnerHost, never, Needs> {
  return Effect.gen(function* makeHost() {
    const path = yield* Path.Path;
    const npmCookout = yield* npmBin(made);
    const cookout = Bool.match(options.installedWithNpm ?? false, {
      onFalse: () => COOKOUT_ARGV,
      onTrue: () => [NODE, npmCookout],
    });
    const nowhere = path.join(made.root, "no-proc");
    const host = {
      boot: { deviceFile: nowhere, kernelStat: nowhere, machine: nowhere, pidNamespace: nowhere },
      cookout,
      osRelease: path.join(made.root, "osrelease"),
      platform: options.platform,
      processes: nowhere,
      uid: TEST_UID,
      wslConf: path.join(made.root, "wsl.conf"),
    };
    yield* writeIfGiven(host.osRelease, options.osRelease);
    yield* writeIfGiven(host.wslConf, options.wslConf);
    return host;
  });
}

function serviceHost(options: ServiceHostOptions): Effect.Effect<ServiceHost, never, Needs> {
  return Effect.gen(function* makeServiceHost() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const made = yield* folders;
    const home = path.join(made.root, "home");
    const stateFolder = path.join(home, "state");
    yield* Effect.orDie(fs.makeDirectory(stateFolder, { mode: PRIVATE_FOLDER, recursive: true }));
    const npmFolder = yield* fakeTools(made, options);
    const host = yield* hostOn(made, options);
    const calls = Effect.provideService(callsIn(made.log), FileSystem.FileSystem, fs);
    return {
      calls,
      env: { COOKOUT_STATE_DIR: stateFolder, HOME: home, PATH: `${made.bin}:/usr/bin:/bin` },
      folder: made.root,
      home,
      host,
      npmFolder,
      stateFolder,
    };
  });
}

export { type RunnerHost, type ServiceHost, type ServiceHostOptions, serviceHost };
