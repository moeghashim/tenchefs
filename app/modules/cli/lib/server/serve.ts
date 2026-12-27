import { Array as Arr, Cause, Effect, Function, Layer, Option, Predicate, Schema, String as Str } from "effect";
import {
  BoardUrl,
  boardUrlLayer,
  domainLayers,
  installedBoardUpdates,
  openRoutes,
  releaseRegistryLive,
  routes,
  triggerCallerLive,
} from "./route-list.ts";
import { Command, Flag } from "effect/cli";
import { CommandFailed, printStderrText } from "./output.ts";
import type { ServeLayers, ServedStorage } from "./serve-stores.ts";
import { announced, retiredAdminSettingWarned, storageUnavailable } from "./serve-boot.ts";
import {
  assetStoreChecked,
  chosenAssetStore,
  frameAncestorsOrRefuse,
  otherSecretsKey,
  secretsCipherOrRefuse,
  secretsSealed,
  servedStorage,
} from "./serve-stores.ts";
import { behindFly, databasePath, host, port, publicUrl, retiredAdminSetting } from "../../../config/server.ts";
import { httpServer, serverUrl } from "../../../http/server.ts";
import type { Serving } from "../../../http/server.ts";
import { requireTokenWithinLimit } from "./gate.ts";

export type { ServeLayers } from "./serve-stores.ts";

const boardUrlServed = Layer.effectDiscard(
  Effect.gen(function* tellBoardUrlTheServedAddress() {
    const boardUrl = yield* BoardUrl;
    const address = yield* serverUrl;
    yield* boardUrl.served(address);
  }),
);

export const cookoutServer = (serving: Serving) =>
  Layer.provideMerge(
    boardUrlServed,
    httpServer(serving, { gated: routes, open: openRoutes }, requireTokenWithinLimit),
  ).pipe(
    Layer.provideMerge(domainLayers),
    Layer.provideMerge(boardUrlLayer(serving.publicUrl ?? "")),
    Layer.provideMerge(secretsSealed),
  );

function webFolderOf({ webFolder }: ServeLayers): Pick<Serving, "webFolder"> {
  return Option.match(Option.fromNullishOr(webFolder), {
    onNone: () => ({}),
    onSome: (folder) => ({ webFolder: folder }),
  });
}

const isCommandFailed = Schema.is(CommandFailed);
const lineBreaks = /\s*\n\s*/gv;
const serveFailed = Effect.fail(CommandFailed.make({ code: "serve_failed" }));

function textProperty(failure: unknown, key: string): Option.Option<string> {
  if (!Predicate.hasProperty(failure, key)) {
    return Option.none();
  }
  const value: unknown = failure[key];
  return Option.liftPredicate(value, Predicate.isString);
}

function messageOf(failure: unknown): string {
  const message = Option.filter(textProperty(failure, "message"), Str.isNonEmpty);
  if (Option.isSome(message)) {
    return message.value;
  }
  if (Predicate.hasProperty(failure, "cause") && Predicate.isNotNullish(failure.cause)) {
    return messageOf(failure.cause);
  }
  return String(failure);
}

function tagOf(failure: unknown): string {
  const tag = Option.orElse(textProperty(failure, "_tag"), () => textProperty(failure, "name"));
  return Option.getOrElse(tag, () => "Defect");
}

function firstStackFrame(failure: unknown): string {
  const lines = Str.split(
    Option.getOrElse(textProperty(failure, "stack"), () => ""),
    "\n",
  );
  const frame = Arr.findFirst(lines, (line) => Str.startsWith("at ")(Str.trimStart(line)));
  return Option.match(frame, { onNone: () => "", onSome: (line) => ` (${Str.trim(line)})` });
}

function startFailureLine(cause: Cause.Cause<unknown>, redact: (text: string) => string): string {
  const failure = Cause.squash(cause);
  let line = `cookout board start failed to start: ${tagOf(failure)}: ${messageOf(failure)}`;
  if (!Cause.hasFails(cause)) {
    line += firstStackFrame(failure);
  }
  return redact(Str.replaceAll(lineBreaks, " ")(line));
}

function failedToStart(
  redact: (text: string) => string,
): <Failure>(cause: Cause.Cause<Failure>) => Effect.Effect<never, Failure | CommandFailed> {
  return (cause) => {
    const alreadyPrinted = Cause.hasInterruptsOnly(cause) || isCommandFailed(Cause.squash(cause));
    if (alreadyPrinted) {
      return Effect.failCause(cause);
    }
    return printStderrText(startFailureLine(cause, redact)).pipe(Effect.andThen(serveFailed));
  };
}

const startOn = Effect.fnUntraced(function* startOnStorage(
  layers: ServeLayers,
  listen: Omit<Serving, "webFolder">,
  { path, served }: { readonly path: string; readonly served: ServedStorage },
) {
  const cipher = yield* secretsCipherOrRefuse;
  yield* Effect.flatMap(Effect.orDie(retiredAdminSetting), retiredAdminSettingWarned);
  const onFly = yield* behindFly;
  const frameAncestors = yield* frameAncestorsOrRefuse;
  const assets = yield* chosenAssetStore(path);
  const stores = Layer.merge(layers.storage({ cipher, setting: served.setting }), assets);
  const server = cookoutServer({
    ...listen,
    ...webFolderOf(layers),
    behindFly: onFly,
    frameAncestors,
  });
  const callsOut = Layer.mergeAll(
    triggerCallerLive,
    releaseRegistryLive,
    installedBoardUpdates({ db: path, port: listen.port }),
  );
  const services = yield* Layer.build(Layer.provideMerge(server, stores).pipe(Layer.provide(callsOut))).pipe(
    Effect.catchTags({
      SecretsKeyMismatch: () => otherSecretsKey,
      StorageUnavailable: storageUnavailable(served.redact),
    }),
  );
  yield* announced({ publicUrl: listen.publicUrl, served }).pipe(
    Effect.andThen(Effect.forkScoped(assetStoreChecked(served))),
    Effect.provideContext(services),
  );
});

const runServer = (layers: ServeLayers, listen: Omit<Serving, "webFolder">, path: string) =>
  Effect.gen(function* () {
    const served = yield* servedStorage(path).pipe(Effect.catchCause(failedToStart(Function.identity)));
    const started = startOn(layers, listen, { path, served });
    yield* Effect.catchCause(started, failedToStart(served.redact));
  }).pipe(Effect.andThen(Effect.never), Effect.scoped);

export const startSyntax = Command.make("start", {
  db: Flag.String("db").pipe(
    Flag.withFallbackConfig(databasePath),
    Flag.withDescription("The SQLite file (COOKOUT_DB), when DATABASE_URL is unset."),
  ),
  host: Flag.String("host").pipe(
    Flag.withFallbackConfig(host),
    Flag.withDescription("The address to listen on (COOKOUT_HOST)."),
  ),
  port: Flag.Int("port").pipe(Flag.withFallbackConfig(port), Flag.withDescription("The port to listen on (PORT).")),
  publicUrl: Flag.String("public-url").pipe(
    Flag.withFallbackConfig(publicUrl),
    Flag.withDescription("The address it is deployed at, whose host it also answers (COOKOUT_PUBLIC_URL)."),
  ),
}).pipe(
  Command.withDescription(
    "Run the board's server in the foreground, on Postgres at DATABASE_URL or else SQLite. `cookout board install` runs it as a service.",
  ),
);

export const startCommand = (layers: ServeLayers) =>
  startSyntax.pipe(
    Command.withHandler((flags) =>
      runServer(layers, { host: flags.host, port: flags.port, publicUrl: flags.publicUrl }, flags.db),
    ),
  );
