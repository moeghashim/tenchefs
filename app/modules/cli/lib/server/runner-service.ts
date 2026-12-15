import { installService, serviceOf, uninstallService } from "./user-service.ts";
import { Effect } from "effect";
import type { ServiceKind } from "./user-service.ts";

const LOG = "runner.log";
const SERVICE_FILE = 0o644;

const runnerService: ServiceKind = {
  fileMode: SERVICE_FILE,
  label: "dev.cookout.runner",
  name: "runner",
  settings: ({ cookout, path, stateFolder }) =>
    Effect.succeed({
      args: ["runner", "start"],
      cookout,
      description: "cookout runner: wakes registered agents on mentions",
      environment: { COOKOUT_STATE_DIR: stateFolder },
      folders: [stateFolder],
      log: path.join(stateFolder, LOG),
    }),
  unit: "cookout-runner.service",
};

const install = installService(runnerService);
const uninstall = uninstallService(runnerService);
const service = serviceOf(runnerService);

export { type Service, type ServiceVerb } from "./user-service.ts";
export { install, service, uninstall };
