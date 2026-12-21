import type { AdminActed, SessionMade, TokensEnded } from "../../../identities/server.ts";
import { Array as Arr, Context, DateTime, Effect, Layer, Option, Predicate, PubSub } from "effect";
import type { Identity, IdentityName, TokenHash } from "../../../identities/index.ts";
import { IdentityChanges, offlineAlertsOn } from "../../../identities/server.ts";
import type { InboxAlert, LoginAlert } from "../../index.ts";
import type { OfflineAlertId, OfflineReason, Presence } from "../../../presence/index.ts";
import type { StorageUnavailable, StoredInboxAlert, StoredLoginAlert, StoredUpdate } from "../../../storage/server.ts";
import { boardOf, isReachedUpdate, shownWith } from "./alerts-shown.ts";
import { isOfflineAlertId, offlineAlertNotFound } from "../../../presence/index.ts";
import type { Board } from "./alerts-shown.ts";
import type { IsoTime } from "../../../time/index.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Scope } from "effect";
import { Storage } from "../../../storage/server.ts";
import { isOfflineAlert } from "../../index.ts";
import { isoTimeOf } from "../../../time/server.ts";

type Fails<Value> = Effect.Effect<Value, Refusal | StorageUnavailable>;

interface OwnedAlert {
  readonly owner: IdentityName;
  readonly alert: InboxAlert;
}

interface OfflineAlertsService {
  readonly raise: (agent: IdentityName, offlineReason: OfflineReason) => Effect.Effect<void>;
  readonly backOnline: (agent: IdentityName) => Effect.Effect<void>;
  readonly raiseTriggerFailure: (agent: IdentityName, trigger: TriggerFailure) => Effect.Effect<void>;
  readonly triggerCleared: (agent: IdentityName) => Effect.Effect<void>;
  readonly list: (caller: Identity) => Effect.Effect<readonly InboxAlert[], StorageUnavailable>;
  readonly markRead: (caller: Identity, asked: string) => Fails<InboxAlert>;
  readonly markAllRead: (
    caller: Identity,
    upTo: OfflineAlertId,
  ) => Effect.Effect<readonly InboxAlert[], StorageUnavailable>;
  readonly changed: Effect.Effect<PubSub.Subscription<OwnedAlert>, never, Scope.Scope>;
  readonly warningsFor: (viewer: IdentityName) => Effect.Effect<(presence: Presence) => Presence, StorageUnavailable>;
  readonly raiseUpdate: (admins: readonly IdentityName[], update: StoredUpdate) => Effect.Effect<void>;
  readonly clearUpdates: (
    admins: readonly IdentityName[],
    reached: (version: string) => boolean,
  ) => Effect.Effect<void>;
}

class OfflineAlerts extends Context.Service<OfflineAlerts, OfflineAlertsService>()(
  "@ai-hero/cookout/inbox/lib/server/offline-alerts/OfflineAlerts",
) {}

type Publish = (owner: IdentityName) => (alerts: readonly InboxAlert[]) => Effect.Effect<void>;

type Shows = (owner: IdentityName) => Effect.Effect<(alert: StoredInboxAlert) => InboxAlert, StorageUnavailable>;

interface On {
  readonly storage: Storage["Service"];
  readonly publish: Publish;
  readonly shows: Shows;
}

const NOT_FOUND = 404;
const FIRST_PARAMETER = 0;
const ONE_AT_A_TIME = { concurrency: 1, discard: true } as const;

const NO_CURRENT = Option.getOrUndefined(Option.none<TokenHash>());

const now: Effect.Effect<IsoTime> = Effect.map(DateTime.now, isoTimeOf);

function alertNotFound(asked: string): Refusal {
  return { code: offlineAlertNotFound, message: `You have no offline alert ${asked}.`, status: NOT_FOUND };
}

function ownerOf(found: Identity | undefined): Option.Option<IdentityName> {
  return Option.flatMap(Option.fromNullishOr(found), (identity) => {
    if (identity.kind === "agent") {
      return Option.some(identity.owner);
    }
    return Option.none();
  });
}

function ownerOfAgent(storage: Storage["Service"], agent: IdentityName): Effect.Effect<Option.Option<IdentityName>> {
  return storage.findIdentityByName(agent).pipe(Effect.map(ownerOf), Effect.orElseSucceed(Option.none));
}

function ownerToAlert(storage: Storage["Service"], agent: IdentityName): Effect.Effect<Option.Option<IdentityName>> {
  return storage.findIdentityByName(agent).pipe(
    Effect.map((found) =>
      Option.filter(ownerOf(found), () => Predicate.isNotUndefined(found) && offlineAlertsOn(found)),
    ),
    Effect.orElseSucceed(Option.none),
  );
}

type Raising = Pick<NewOfflineAlert, "agent" | "offlineReason" | "trigger">;

type NewOfflineAlert = Parameters<Storage["Service"]["recordOfflineAlert"]>[typeof FIRST_PARAMETER];

type TriggerFailure = NonNullable<NewOfflineAlert["trigger"]>;

function raised({ publish, storage }: On, raising: Raising): Effect.Effect<void> {
  return Effect.gen(function* raiseAlert() {
    const owner = yield* ownerToAlert(storage, raising.agent);
    if (Option.isNone(owner)) {
      return;
    }
    const raisedAt = yield* now;
    const alert = yield* storage.recordOfflineAlert({ ...raising, owner: owner.value, raisedAt });
    yield* publish(owner.value)([alert]);
  }).pipe(Effect.ignore);
}

type MarkBack = Storage["Service"]["markBackOnline"];

function wasBack({ publish, storage }: On, agent: IdentityName, markBack: MarkBack): Effect.Effect<void> {
  return Effect.gen(function* markBackOnline() {
    const owner = yield* ownerOfAgent(storage, agent);
    const at = yield* now;
    const back = yield* markBack(agent, at);
    yield* Effect.forEach(Option.toArray(owner), (named) => publish(named)(back), ONE_AT_A_TIME);
  }).pipe(Effect.ignore);
}

function clearedFor(on: On, agent: IdentityName, owner: IdentityName): Effect.Effect<void, StorageUnavailable> {
  return Effect.gen(function* clearWhenTurnedOff() {
    const at = yield* now;
    const offline = yield* on.storage.markBackOnline(agent, at);
    const unreachable = yield* on.storage.markTriggerAlertsCleared(agent, at);
    const read = yield* Effect.forEach([...offline, ...unreachable], ({ id }) => on.storage.markAlertRead(owner, id), {
      concurrency: 1,
    });
    yield* on.publish(owner)(Arr.filter(Arr.filter(read, Predicate.isNotNull), isOfflineAlert));
  });
}

function clearedOff(on: On, agent: IdentityName): Effect.Effect<void> {
  return Effect.flatMap(ownerOfAgent(on.storage, agent), (owner) =>
    Effect.forEach(Option.toArray(owner), (named) => clearedFor(on, agent, named), ONE_AT_A_TIME),
  ).pipe(Effect.ignore);
}

function markedRead({ publish, shows, storage }: On, caller: Identity, asked: string): Fails<InboxAlert> {
  return Effect.gen(function* markOneRead() {
    const notFound = alertNotFound(asked);
    const named = Option.liftPredicate(Number(asked), isOfflineAlertId);
    const id = yield* Effect.mapError(Effect.fromOption(named), () => notFound);
    const marked = yield* storage.markAlertRead(caller.name, id);
    const stored = yield* Effect.mapError(Effect.fromNullishOr(marked), () => notFound);
    const show = yield* shows(caller.name);
    const alert = show(stored);
    yield* publish(caller.name)([alert]);
    return alert;
  });
}

function warnedAgents(alerts: readonly StoredInboxAlert[]): ReadonlySet<IdentityName> {
  const offline = Arr.filter(alerts, isOfflineAlert);
  const stillOffline = Arr.filter(offline, ({ backOnlineAt }) => Predicate.isUndefined(backOnlineAt));
  return new Set(Arr.map(stillOffline, ({ agent }) => agent));
}

function warnedIn(warned: ReadonlySet<IdentityName>): (presence: Presence) => Presence {
  return (presence) => {
    if (presence.online || !warned.has(presence.identity)) {
      return presence;
    }
    return { ...presence, warning: true };
  };
}

function warnings(
  storage: Storage["Service"],
  viewer: IdentityName,
): Effect.Effect<(presence: Presence) => Presence, StorageUnavailable> {
  return Effect.map(storage.listAlerts(viewer), (alerts) => warnedIn(warnedAgents(alerts)));
}

function publisher(publishOne: (owned: OwnedAlert) => Effect.Effect<boolean>): Publish {
  return (owner) => (alerts) => Effect.forEach(alerts, (alert) => publishOne({ alert, owner }), ONE_AT_A_TIME);
}

function showsBy(storage: Storage["Service"], board: Board): Shows {
  return (owner) =>
    Effect.gen(function* showAlerts() {
      const at = yield* now;
      const sessions = yield* storage.listSessions({ current: NO_CURRENT, identity: owner, now: at });
      return shownWith({ ...board, live: new Set(Arr.map(sessions, ({ id }) => id)) });
    });
}

function shownIn(
  on: On,
  owner: IdentityName,
  alerts: readonly StoredInboxAlert[],
): Effect.Effect<readonly InboxAlert[], StorageUnavailable> {
  return Effect.map(on.shows(owner), (show) => Arr.map(alerts, show));
}

function shownThenPublished(
  on: On,
  owner: IdentityName,
  alerts: readonly StoredInboxAlert[],
): Effect.Effect<readonly InboxAlert[], StorageUnavailable> {
  return Effect.tap(shownIn(on, owner, alerts), on.publish(owner));
}

function loginOf({ identity: _owner, ...made }: SessionMade): StoredLoginAlert["login"] {
  return { ...made, kind: "new session" };
}

function raisedLogin(on: On, made: SessionMade): Effect.Effect<void> {
  return Effect.gen(function* raiseLoginAlert() {
    const raisedAt = yield* now;
    const alert = yield* on.storage.recordLoginAlert({ login: loginOf(made), owner: made.identity, raisedAt });
    yield* shownThenPublished(on, made.identity, [alert]);
  }).pipe(Effect.ignore);
}

function raisedAdminAct(on: On, { identity, ...act }: AdminActed): Effect.Effect<void> {
  return Effect.gen(function* raiseAdminActAlert() {
    const raisedAt = yield* now;
    const alert = yield* on.storage.recordLoginAlert({
      login: { ...act, kind: "admin act" },
      owner: identity,
      raisedAt,
    });
    yield* shownThenPublished(on, identity, [alert]);
  }).pipe(Effect.ignore);
}

function isEndedSession(alert: InboxAlert): alert is LoginAlert {
  return "login" in alert && alert.login.kind === "new session" && alert.login.ended;
}

function raisedUpdateFor(on: On, update: StoredUpdate): (admin: IdentityName) => Effect.Effect<void> {
  return (admin) =>
    Effect.gen(function* raiseUpdateAlert() {
      const raisedAt = yield* now;
      const { raised: raisedAlert, replaced } = yield* on.storage.raiseUpdateAlert({ owner: admin, raisedAt, update });
      const gone = Arr.map(replaced, (alert) => ({ ...alert, read: true }));
      yield* shownThenPublished(on, admin, [...gone, ...Arr.fromNullishOr(raisedAlert)]);
    }).pipe(Effect.ignore);
}

function clearedUpdatesFor(
  on: On,
  reached: (version: string) => boolean,
): (admin: IdentityName) => Effect.Effect<void> {
  return (admin) =>
    Effect.gen(function* clearReachedUpdates() {
      const alerts = yield* Effect.map(on.storage.listAlerts(admin), Arr.filter(isReachedUpdate(reached)));
      const read = yield* Effect.forEach(alerts, ({ id }) => on.storage.markAlertRead(admin, id), { concurrency: 1 });
      yield* shownThenPublished(on, admin, Arr.filter(read, Predicate.isNotNull));
    }).pipe(Effect.ignore);
}

function republishedEnded(on: On, { identity }: TokensEnded): Effect.Effect<void> {
  return Effect.gen(function* republishEnded() {
    const stored = yield* on.storage.listAlerts(identity);
    const shown = yield* shownIn(on, identity, stored);
    yield* on.publish(identity)(Arr.filter(shown, isEndedSession));
  }).pipe(Effect.ignore);
}

const offlineAlertsLayer: Layer.Layer<OfflineAlerts, never, Storage | IdentityChanges> = Layer.effect(
  OfflineAlerts,
  Effect.gen(function* openOfflineAlerts() {
    const storage = yield* Storage;
    const changes = yield* IdentityChanges;
    const board = yield* boardOf(storage);
    const hub = yield* PubSub.unbounded<OwnedAlert>();
    const on: On = {
      publish: publisher((owned) => PubSub.publish(hub, owned)),
      shows: showsBy(storage, board),
      storage,
    };
    yield* changes.onSessionMade((made) => raisedLogin(on, made));
    yield* changes.onAdminActed((acted) => raisedAdminAct(on, acted));
    yield* changes.onTokensEnded((ended) => republishedEnded(on, ended));
    yield* changes.onOfflineAlertsOff((agent) => clearedOff(on, agent));
    return {
      backOnline: (agent) => wasBack(on, agent, storage.markBackOnline),
      changed: PubSub.subscribe(hub),
      clearUpdates: (admins, reached) => Effect.forEach(admins, clearedUpdatesFor(on, reached), ONE_AT_A_TIME),
      list: (caller) => Effect.flatMap(storage.listAlerts(caller.name), (alerts) => shownIn(on, caller.name, alerts)),
      markAllRead: (caller, upTo) =>
        Effect.flatMap(storage.markAlertsRead(caller.name, upTo), (read) => shownThenPublished(on, caller.name, read)),
      markRead: (caller, asked) => markedRead(on, caller, asked),
      raise: (agent, offlineReason) => raised(on, { agent, offlineReason }),
      raiseTriggerFailure: (agent, trigger) => raised(on, { agent, offlineReason: "trigger failed", trigger }),
      raiseUpdate: (admins, update) => Effect.forEach(admins, raisedUpdateFor(on, update), ONE_AT_A_TIME),
      triggerCleared: (agent) => wasBack(on, agent, storage.markTriggerAlertsCleared),
      warningsFor: (viewer) => warnings(storage, viewer),
    } satisfies OfflineAlertsService;
  }),
);

function unread<Alert extends InboxAlert>(alerts: readonly Alert[]): readonly Alert[] {
  return Arr.filter(alerts, ({ read }) => !read);
}

export { OfflineAlerts, offlineAlertsLayer, unread };
