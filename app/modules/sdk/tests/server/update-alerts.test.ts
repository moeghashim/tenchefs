import { Array as Arr, Effect, Layer } from "effect";
import type { CookoutClient, UpdateAlert } from "../../index.ts";
import { TestCookout, answer, testCookout } from "../../../testing/server.ts";
import { WebhookFake, webhookFake } from "../../../webhook-fake/server.ts";
import { expect, it } from "@effect/vitest";
import { TestClock } from "effect/testing";
import type { TestCookoutOptions } from "../../../testing/server.ts";

const ADMIN = { admin: true, kind: "human" } as const;
const HUMAN = { kind: "human" } as const;
const ONE_AT_A_TIME = { concurrency: 1 } as const;
const SETTLE = "30 millis";
const A_DAY = "1 day";
const RUNNING = "0.23.5";
const NEWER = "0.24.0";
const NEWEST = "0.25.0";
const SNAPSHOT = "0.23.6-next-20261215124400-7677c30a1b2c";
const LATER_SNAPSHOT = "0.23.6-next-20261216090000-0123456789ab";
const REPOSITORY = "https://github.com/mattpocock/cookout";
const NONE = 0;
const ONE = 1;
const SERVER_ERROR = 500;

const settled: Effect.Effect<void> = TestClock.withLive(Effect.sleep(SETTLE));

const aDayPasses: Effect.Effect<void> = Effect.andThen(Effect.andThen(settled, TestClock.adjust(A_DAY)), settled);

const onLatest = testCookout({ runningVersion: RUNNING });

function isUpdate(alert: object): alert is UpdateAlert {
  return "update" in alert;
}

function updateAlerts(client: CookoutClient): Effect.Effect<readonly UpdateAlert[]> {
  return Effect.map(
    answer(() => client.inbox()),
    ({ alerts }) => Arr.filter(alerts, isUpdate),
  );
}

function versionsIn(alerts: readonly UpdateAlert[]): readonly string[] {
  return Arr.map(alerts, ({ update }) => update.version);
}

function whatsNewIn(alerts: readonly UpdateAlert[]): readonly string[] {
  return Arr.map(alerts, ({ update }) => update.whatsNew);
}

const adminsUpdateAlerts = Effect.gen(function* readAdminsUpdateAlerts() {
  const cookout = yield* TestCookout;
  return yield* updateAlerts(cookout.client);
});

function publishedForADay(version: string): Effect.Effect<void, never, TestCookout> {
  return Effect.gen(function* publish() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.publish("latest", version);
    yield* aDayPasses;
  });
}

it.effect("the update check gives every admin one update alert for a newer version, and a non-admin none", () =>
  Effect.gen(function* everyAdmin() {
    const cookout = yield* TestCookout;
    const grace = yield* cookout.createIdentity("grace", ADMIN);
    const bob = yield* cookout.createIdentity("bob", HUMAN);
    yield* publishedForADay(NEWER);

    const [first, second, others] = yield* Effect.all(
      [updateAlerts(cookout.client), updateAlerts(grace.client), updateAlerts(bob.client)],
      ONE_AT_A_TIME,
    );

    expect(versionsIn(first)).toStrictEqual([NEWER]);
    expect(Arr.map(second, ({ read, update }) => ({ read, update }))).toStrictEqual([
      {
        read: false,
        update: {
          command: `npm i -g @ai-hero/cookout@${NEWER}`,
          database: "sqlite",
          inPlace: false,
          running: RUNNING,
          track: "latest",
          version: NEWER,
          whatsNew: `${REPOSITORY}/blob/main/CHANGELOG.md#0240`,
        },
      },
    ]);
    expect(others).toStrictEqual([]);
  }).pipe(Effect.provide(onLatest)),
);

it.effect("the update check adds nothing when the track still names the same version", () =>
  Effect.gen(function* sameVersion() {
    yield* publishedForADay(NEWER);
    const before = yield* adminsUpdateAlerts;
    yield* aDayPasses;
    const after = yield* adminsUpdateAlerts;

    expect({ after, versions: versionsIn(before) }).toStrictEqual({ after: before, versions: [NEWER] });
  }).pipe(Effect.provide(onLatest)),
);

it.effect("the update check replaces the update alert when a newer version comes", () =>
  Effect.gen(function* newerVersion() {
    yield* publishedForADay(NEWER);
    yield* publishedForADay(NEWEST);
    const alerts = yield* adminsUpdateAlerts;

    expect(versionsIn(alerts)).toStrictEqual([NEWEST]);
  }).pipe(Effect.provide(onLatest)),
);

it.effect("an update check whose registry fails raises no update alert", () =>
  Effect.gen(function* registryFails() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.fail;
    yield* aDayPasses;
    const reads = yield* cookout.registry.reads;
    const alerts = yield* adminsUpdateAlerts;

    expect({ alerts, reads: reads > NONE }).toStrictEqual({ alerts: [], reads: true });
  }).pipe(Effect.provide(testCookout({ storage: "sqlite" }))),
);

it.effect("a board with the update check off never reads the registry nor raises an update alert", () =>
  Effect.gen(function* checkOff() {
    const cookout = yield* TestCookout;
    yield* publishedForADay(NEWER);
    const reads = yield* cookout.registry.reads;
    const alerts = yield* adminsUpdateAlerts;

    expect({ alerts, reads }).toStrictEqual({ alerts: [], reads: NONE });
  }).pipe(Effect.provide(testCookout({ updateCheck: false }))),
);

interface Published {
  readonly name: string;
  readonly track: "latest" | "next";
  readonly running: string;
  readonly published: string;
  readonly whatsNew: readonly string[];
}

const versions: readonly Published[] = [
  { name: "the version that runs", published: RUNNING, running: RUNNING, track: "latest", whatsNew: [] },
  { name: "an older version", published: "0.23.4", running: RUNNING, track: "latest", whatsNew: [] },
  { name: "something that is no version", published: "soon", running: RUNNING, track: "latest", whatsNew: [] },
  { name: "a snapshot of the release that runs", published: SNAPSHOT, running: "0.23.6", track: "next", whatsNew: [] },
  {
    name: "a snapshot after the release that runs",
    published: SNAPSHOT,
    running: RUNNING,
    track: "next",
    whatsNew: [`${REPOSITORY}/commits/7677c30a1b2c`],
  },
  {
    name: "a later snapshot than the one that runs",
    published: LATER_SNAPSHOT,
    running: SNAPSHOT,
    track: "next",
    whatsNew: [`${REPOSITORY}/compare/7677c30a1b2c...0123456789ab`],
  },
  {
    name: "the release of the snapshot that runs",
    published: "0.23.6",
    running: SNAPSHOT,
    track: "next",
    whatsNew: [`${REPOSITORY}/blob/main/CHANGELOG.md#0236`],
  },
];

it.effect.each(versions)("the update check on $track, for $name", ({ published, running, track, whatsNew }) =>
  Effect.gen(function* whichVersion() {
    const cookout = yield* TestCookout;
    yield* cookout.registry.publish(track, published);
    yield* aDayPasses;
    const alerts = yield* adminsUpdateAlerts;

    expect(whatsNewIn(alerts)).toStrictEqual(whatsNew);
  }).pipe(Effect.provide(testCookout({ releaseTrack: track, runningVersion: running }))),
);

function onRegistry(
  answering: (fake: WebhookFake["Service"]) => Effect.Effect<void>,
  options: TestCookoutOptions,
): Layer.Layer<TestCookout | WebhookFake> {
  return Layer.provideMerge(
    Layer.unwrap(
      Effect.gen(function* answerThenBoot() {
        const fake = yield* WebhookFake;
        yield* answering(fake);
        return testCookout({ ...options, releaseRegistryUrl: fake.url, runningVersion: RUNNING });
      }),
    ),
    webhookFake,
  );
}

const registryCalls = Effect.gen(function* readRegistryCalls() {
  const fake = yield* WebhookFake;
  const calls = yield* fake.waitForCalls(ONE);
  yield* settled;
  return Arr.map(calls, ({ path }) => path);
});

it.effect("a board reading the npm registry reads its track's dist-tag when it starts", () =>
  Effect.gen(function* readsDistTags() {
    const paths = yield* registryCalls;
    const alerts = yield* Effect.repeat(adminsUpdateAlerts, { until: (raised) => raised.length > NONE });

    expect({ paths, versions: versionsIn(alerts) }).toStrictEqual({
      paths: ["/-/package/%40ai-hero%2Fcookout/dist-tags"],
      versions: [NEWER],
    });
  }).pipe(Effect.provide(onRegistry((fake) => fake.answerWith({ latest: NEWER, next: SNAPSHOT }), {}))),
);

it.effect("a board on a track the npm registry names no version on raises no update alert", () =>
  Effect.gen(function* noVersion() {
    const paths = yield* registryCalls;
    const alerts = yield* adminsUpdateAlerts;

    expect({ alerts, reads: paths.length }).toStrictEqual({ alerts: [], reads: ONE });
  }).pipe(Effect.provide(onRegistry((fake) => fake.answerWith({ latest: NEWER }), { releaseTrack: "next" }))),
);

it.effect("a board the npm registry answers with an error raises no update alert", () =>
  Effect.gen(function* registryErrors() {
    const paths = yield* registryCalls;
    const alerts = yield* adminsUpdateAlerts;

    expect({ alerts, reads: paths.length }).toStrictEqual({ alerts: [], reads: ONE });
  }).pipe(Effect.provide(onRegistry((fake) => fake.failNext(ONE, SERVER_ERROR), {}))),
);
