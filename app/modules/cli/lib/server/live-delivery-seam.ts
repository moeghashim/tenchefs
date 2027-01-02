import type { Array as Arr, Effect, FileSystem, Option, Path } from "effect";
import type { InboxItem } from "../../../sdk/index.ts";
import type { Registration } from "./registrations.ts";
import type { Secrets } from "../../../secrets/server.ts";

type LiveDeliveryNeeds = FileSystem.FileSystem | Path.Path | Secrets;

type Reach =
  | { readonly kind: "none" }
  | { readonly kind: "closed"; readonly reason: string }
  | {
      readonly kind: "open";
      readonly post: (items: readonly InboxItem[]) => Effect.Effect<void, string, LiveDeliveryNeeds>;
    };

type LiveDeliveryWarning = Readonly<Record<string, string>> & {
  readonly fix: string;
  readonly warning: string;
};

type WakeCommand = Arr.NonEmptyReadonlyArray<string>;

interface OpenSession {
  readonly inBackground: boolean;
  readonly pid: number;
  readonly turn: "going" | "not-started" | "over";
}

interface MovedFile {
  readonly file: string;
  readonly movedTo: string;
}

type RunBeside = (command: WakeCommand) => Effect.Effect<boolean>;

interface StoppedSession {
  readonly session: string;
  readonly stopped: boolean;
}

interface BackgroundSessions {
  readonly clearLeftovers: Effect.Effect<readonly MovedFile[], never, LiveDeliveryNeeds>;
  readonly command: (
    environment: Readonly<Record<string, string>>,
  ) => Effect.Effect<WakeCommand, never, LiveDeliveryNeeds>;
  readonly open: Effect.Effect<Option.Option<OpenSession>, never, LiveDeliveryNeeds>;
  readonly problemIn: (output: string) => (run: RunBeside) => Effect.Effect<Option.Option<string>>;
  readonly turnProblem: Effect.Effect<Option.Option<string>, never, LiveDeliveryNeeds>;
  readonly stop: (run: RunBeside) => Effect.Effect<StoppedSession, never, LiveDeliveryNeeds>;
}

interface HarnessLiveDelivery {
  readonly ackWithinMinutes: number;
  readonly backgroundOf: (registration: Registration) => Option.Option<BackgroundSessions>;
  readonly freshOf: (registration: Registration) => Option.Option<BackgroundSessions>;
  readonly inboundWarning: (
    registration: Registration,
  ) => Effect.Effect<Option.Option<LiveDeliveryWarning>, never, LiveDeliveryNeeds>;
  readonly reachOf: (registration: Registration) => Effect.Effect<Reach, never, LiveDeliveryNeeds>;
  readonly refusedAsBusy: (output: string) => boolean;
}

export type {
  BackgroundSessions,
  HarnessLiveDelivery,
  LiveDeliveryNeeds,
  LiveDeliveryWarning,
  MovedFile,
  OpenSession,
  Reach,
  RunBeside,
  StoppedSession,
  WakeCommand,
};
