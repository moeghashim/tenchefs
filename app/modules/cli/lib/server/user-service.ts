import { Effect, FileSystem, Option, Path, String as Str } from "effect";
import type { HostKind, ServiceName } from "./runner-host.ts";
import { checkFolder, stateFolderPath } from "./state-folder.ts";
import { enableLinger, must, runSteps } from "./service-steps.ts";
import { home, xdgConfigHome } from "../../../config/server.ts";
import { hostKind, wslSystemdOn } from "./runner-host.ts";
import { plistText, unitText } from "./service-files.ts";
import type { CallFailure } from "./adapters/sdk.ts";
import type { ChildProcessSpawner } from "effect/process";
import { RunnerHost as Host } from "./host.ts";
import type { RunnerHost } from "./host.ts";
import type { ServiceSettings } from "./service-files.ts";
import type { Step } from "./service-steps.ts";

interface Place {
  readonly cookout: readonly string[];
  readonly path: Path.Path;
  readonly stateFolder: string;
}

interface KindSettings extends Omit<ServiceSettings, "label"> {
  readonly folders: readonly string[];
}

interface ServiceKind {
  readonly fileMode: number;
  readonly label: string;
  readonly name: ServiceName;
  readonly settings: (place: Place) => Effect.Effect<KindSettings, CallFailure, FileSystem.FileSystem | Path.Path>;
  readonly unit: string;
}

type ServiceVerb = "restart" | "stop";

interface Service {
  readonly afterRemove: readonly Step[];
  readonly control: Readonly<Record<ServiceVerb, readonly Step[]>>;
  readonly file: string;
  readonly folders: readonly string[];
  readonly install: readonly Step[];
  readonly kind: HostKind;
  readonly mode: number;
  readonly settings: ServiceSettings;
  readonly stop: readonly Step[];
  readonly text: string;
}

interface Placed {
  readonly folders: { readonly config: string; readonly home: string };
  readonly host: RunnerHost;
  readonly kind: HostKind;
  readonly made: readonly string[];
  readonly mode: number;
  readonly service: ServiceKind;
  readonly settings: ServiceSettings;
}

interface Installed {
  readonly file: string;
  readonly installed: true;
  readonly log: string;
  readonly platform: HostKind;
  readonly ran: readonly string[];
  readonly windowsLogonTask?: string;
}

interface Uninstalled {
  readonly file: string;
  readonly platform: HostKind;
  readonly ran: readonly string[];
  readonly removed: boolean;
}

type Spawner = ChildProcessSpawner.ChildProcessSpawner;
type Needs = Spawner | FileSystem.FileSystem | Path.Path;

const PRIVATE_FOLDER = 0o700;
const KEEP_WSL_RUNNING = "wsl.exe --exec sleep infinity";
const LOGON_TASK = `In a Windows terminal opened with Run as administrator, run: schtasks /create /tn "cookout runner" /sc onlogon /tr "${KEEP_WSL_RUNNING}". Without administrator rights, add a shortcut to shell:startup whose target is ${KEEP_WSL_RUNNING} instead.`;
const NO_LOGON_TASK = {};

function noHome(name: ServiceName): CallFailure {
  return {
    code: "state_folder_missing",
    message: `Set HOME so install has a home folder to put the service in, and a state folder for the ${name}.`,
  };
}

function systemdService({ folders, host, kind, made, mode, service, settings }: Placed, path: Path.Path): Service {
  const { unit } = service;
  return {
    afterRemove: [must("systemctl", "--user", "daemon-reload")],
    control: {
      restart: [must("systemctl", "--user", "restart", unit)],
      stop: [must("systemctl", "--user", "stop", unit)],
    },
    file: path.join(folders.config, "systemd", "user", unit),
    folders: made,
    install: [
      enableLinger(host.uid),
      must("systemctl", "--user", "daemon-reload"),
      must("systemctl", "--user", "enable", "--now", unit),
    ],
    kind,
    mode,
    settings,
    stop: [must("systemctl", "--user", "disable", "--now", unit)],
    text: unitText(settings),
  };
}

function launchdService({ folders, host, made, mode, service, settings }: Placed, path: Path.Path): Service {
  const domain = `gui/${String(host.uid)}`;
  const { label } = service;
  const file = path.join(folders.home, "Library", "LaunchAgents", `${label}.plist`);
  const bootout: Step = { argv: ["launchctl", "bootout", `${domain}/${label}`], mayFail: true };
  const bootstrap = must("launchctl", "bootstrap", domain, file);
  return {
    afterRemove: [],
    control: { restart: [bootout, bootstrap], stop: [bootout] },
    file,
    folders: made,
    install: [bootout, bootstrap],
    kind: "macos",
    mode,
    settings,
    stop: [bootout],
    text: plistText(settings),
  };
}

function configFolder(path: Path.Path, homeFolder: string): Effect.Effect<string> {
  return Effect.map(Effect.orDie(xdgConfigHome), (folder) =>
    Option.getOrElse(Option.liftPredicate(folder, Str.isNonEmpty), () => path.join(homeFolder, ".config")),
  );
}

interface HomeFolders {
  readonly homeFolder: string;
  readonly stateFolder: string;
}

function homeFolders(name: ServiceName): Effect.Effect<HomeFolders, CallFailure, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* findHomeFolders() {
    const homeFolder = yield* Effect.orDie(home);
    const stateFolder = yield* stateFolderPath;
    if (Option.isNone(stateFolder) || Str.isEmpty(homeFolder)) {
      return yield* Effect.fail(noHome(name));
    }
    return { homeFolder, stateFolder: stateFolder.value };
  });
}

function placed(service: ServiceKind): Effect.Effect<Placed, CallFailure, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* placeIt() {
    const path = yield* Path.Path;
    const host = yield* Host;
    const kind = yield* hostKind(service.name);
    const { homeFolder, stateFolder } = yield* homeFolders(service.name);
    const config = yield* configFolder(path, homeFolder);
    const { folders, ...rest } = yield* service.settings({
      cookout: host.cookout,
      path,
      stateFolder,
    });
    const settings = { ...rest, label: service.label };
    const mode = service.fileMode;
    return { folders: { config, home: homeFolder }, host, kind, made: folders, mode, service, settings };
  });
}

function serviceOf(kind: ServiceKind): Effect.Effect<Service, CallFailure, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* serviceOfHost() {
    const path = yield* Path.Path;
    const where = yield* placed(kind);
    if (where.kind === "macos") {
      return launchdService(where, path);
    }
    return systemdService(where, path);
  });
}

function ensureFolder(folder: string): Effect.Effect<void, CallFailure, FileSystem.FileSystem> {
  return Effect.gen(function* makeStateFolder() {
    const fs = yield* FileSystem.FileSystem;
    const exists = yield* checkFolder({ folder, fs });
    if (!exists) {
      yield* Effect.orDie(fs.makeDirectory(folder, { mode: PRIVATE_FOLDER, recursive: true }));
    }
  });
}

function writeService(found: Service): Effect.Effect<void, CallFailure, FileSystem.FileSystem | Path.Path> {
  return Effect.gen(function* writeServiceFile() {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    yield* Effect.forEach(found.folders, ensureFolder, { concurrency: 1, discard: true });
    yield* Effect.orDie(fs.makeDirectory(path.dirname(found.file), { recursive: true }));
    yield* Effect.orDie(fs.writeFileString(found.file, found.text, { mode: found.mode }));
    yield* Effect.orDie(fs.chmod(found.file, found.mode));
  });
}

function logonTask(kind: HostKind): { readonly windowsLogonTask?: string } {
  if (kind === "wsl2") {
    return { windowsLogonTask: LOGON_TASK };
  }
  return NO_LOGON_TASK;
}

function installService(kind: ServiceKind): Effect.Effect<Installed, CallFailure, Needs> {
  return Effect.gen(function* install() {
    const found = yield* serviceOf(kind);
    if (found.kind === "wsl2") {
      yield* wslSystemdOn(kind.name);
    }
    yield* writeService(found);
    const ran = yield* runSteps({ name: kind.name, steps: found.install });
    const { log } = found.settings;
    return { file: found.file, installed: true as const, log, platform: found.kind, ran, ...logonTask(found.kind) };
  });
}

function uninstallService(kind: ServiceKind): Effect.Effect<Uninstalled, CallFailure, Needs> {
  return Effect.gen(function* uninstall() {
    const fs = yield* FileSystem.FileSystem;
    const found = yield* serviceOf(kind);
    const there = yield* Effect.orDie(fs.exists(found.file));
    if (!there) {
      return { file: found.file, platform: found.kind, ran: [], removed: false };
    }
    const stopped = yield* runSteps({ name: kind.name, steps: found.stop });
    yield* Effect.orDie(fs.remove(found.file, { force: true }));
    const reloaded = yield* runSteps({ name: kind.name, steps: found.afterRemove });
    return { file: found.file, platform: found.kind, ran: [...stopped, ...reloaded], removed: true };
  });
}

export {
  type Installed,
  type Service,
  type ServiceKind,
  type ServiceVerb,
  type Uninstalled,
  installService,
  serviceOf,
  uninstallService,
};
