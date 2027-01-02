import { Array as Arr, Effect, Option, Record, Schema, String as Str, Stream } from "effect";
import type { BackgroundSessions, LiveDeliveryNeeds, WakeCommand } from "./live-delivery-seam.ts";
import { home, logname, proxyEnvironment, user, wakeRunVariable } from "../../../config/server.ts";
import { ChildProcess } from "effect/process";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Recovery } from "./session-recovery.ts";
import type { Registration } from "./registrations.ts";
import type { RunFailure } from "./wake-run-failure.ts";
import type { RunPlace } from "./run-place.ts";

type Beside = Pick<Woken, "background" | "place" | "registration">;

interface Woken {
  readonly background: Option.Option<BackgroundSessions>;
  readonly items: readonly InboxItem[];
  readonly place: RunPlace;
  readonly preface: string;
  readonly recovery: Option.Option<Recovery>;
  readonly refusedAsBusy: (output: string) => boolean;
  readonly registration: Registration;
  readonly settle: (failure: Option.Option<RunFailure>) => Effect.Effect<void>;
}

const FORCE_KILL_AFTER = "5 seconds";

const encodeLine = Schema.encodeEffect(Schema.fromJsonString(Schema.Unknown));

function setOnly(entries: readonly (readonly [string, string])[]): Readonly<Record<string, string>> {
  return Record.fromEntries(Arr.filter(entries, ([, value]) => Str.isNonEmpty(value)));
}

function cookoutEnvironment({ place, registration }: Beside): Readonly<Record<string, string>> {
  return {
    COOKOUT_STATE_DIR: place.stateFolder,
    COOKOUT_URL: registration.url,
    [wakeRunVariable]: "1",
  };
}

function runEnvironment(woken: Beside): Effect.Effect<Readonly<Record<string, string>>> {
  const { background, place, registration } = woken;
  const own = Option.match(background, { onNone: () => cookoutEnvironment(woken), onSome: () => ({}) });
  return Effect.gen(function* environmentOfRun() {
    const homeFolder = yield* home;
    const proxies = yield* proxyEnvironment;
    const loginName = yield* logname;
    const userName = yield* user;
    return setOnly([
      ...Record.toEntries(own),
      ["HOME", homeFolder],
      ["HTTPS_PROXY", proxies.httpsProxy],
      ["HTTP_PROXY", proxies.httpProxy],
      ["LOGNAME", loginName],
      ["NO_PROXY", proxies.noProxy],
      ["PATH", registration.path],
      ["USER", userName],
      ...place.memory.environment,
    ]);
  }).pipe(Effect.orDie);
}

function argvOf(woken: Woken): Effect.Effect<WakeCommand, never, LiveDeliveryNeeds> {
  const { background, place, registration } = woken;
  return Option.match(background, {
    onNone: () => Effect.succeed(place.memory.command(registration.wakeCommand)),
    onSome: ({ command }) =>
      Effect.map(command({ ...cookoutEnvironment(woken), PATH: registration.path }), place.memory.detached),
  });
}

function commandOf(woken: Woken): Effect.Effect<ChildProcess.Command, never, LiveDeliveryNeeds> {
  const { items, preface, registration } = woken;
  return Effect.gen(function* makeWakeCommand() {
    const env = yield* runEnvironment(woken);
    const line = yield* Effect.orDie(encodeLine({ items }));
    const [command, ...args] = yield* argvOf(woken);
    return ChildProcess.make(command, args, {
      cwd: registration.directory,
      env,
      extendEnv: false,
      forceKillAfter: FORCE_KILL_AFTER,
      stdin: { stream: Stream.encodeText(Stream.make(`${preface}${line}\n`)) },
    });
  });
}

export { type Beside, type Woken, commandOf, runEnvironment };
