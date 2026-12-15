import { Config, Schema } from "effect";

const DEFAULT_WAKE_RUN_MEMORY = "8G";

const isMemorySize = Schema.makeFilter(
  (size: string) =>
    /^[1-9]\d*[KMGT]?$/u.test(size) ||
    "The wake run memory cap must be a whole number of bytes, or of K, M, G or T, such as 8G or 512M.",
);

export const memorySize = Schema.String.check(isMemorySize);

export const wakeRunMemory = Config.schema(memorySize, "COOKOUT_WAKE_RUN_MEMORY").pipe(
  Config.withDefault(DEFAULT_WAKE_RUN_MEMORY),
);

export const xdgRuntimeDir = Config.String("XDG_RUNTIME_DIR").pipe(Config.withDefault(""));

export const dbusSessionBusAddress = Config.String("DBUS_SESSION_BUS_ADDRESS").pipe(Config.withDefault(""));
