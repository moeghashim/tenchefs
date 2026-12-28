import { Array as Arr, Effect, Option, String as Str } from "effect";
import type { CookoutClient, CookoutEvent, EventStream, SectionId, SectionsResponse } from "../../index.ts";
import { TestCookout, answer, refusal, testCookout } from "../../../testing/server.ts";
import { expect, it } from "@effect/vitest";
import type { Scope } from "effect";
import { request } from "../../../http/client.ts";

const HUMAN = { kind: "human" } as const;
const FORBIDDEN = 403;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const TOO_LONG = 81;
const ONE_AT_A_TIME = { concurrency: 1 } as const;

function idNamed({ sections }: SectionsResponse, name: string): SectionId {
  return Option.getOrThrow(Arr.findFirst(sections, (section) => section.name === name)).id;
}

function madeBy(client: CookoutClient, name: string): Effect.Effect<SectionId> {
  return Effect.map(
    answer(() => client.createSection({ name })),
    (made) => idNamed(made, name),
  );
}

function watching(client: CookoutClient): Effect.Effect<AsyncIterator<CookoutEvent>, never, Scope.Scope> {
  return Effect.map(
    Effect.acquireRelease(
      answer(() => client.watch()),
      (events: EventStream) => answer(() => events.close()),
    ),
    (events) => events[Symbol.asyncIterator](),
  );
}

function isSections(heard: Readonly<IteratorResult<CookoutEvent>>): boolean {
  return heard.done === true || heard.value.type === "sections";
}

function nextSections(events: Readonly<AsyncIterator<CookoutEvent>>): Effect.Effect<CookoutEvent | null> {
  return Effect.map(
    Effect.repeat(
      answer(() => events.next()),
      { until: isSections },
    ),
    (heard: Readonly<IteratorResult<CookoutEvent>>) => {
      if (heard.done === true) {
        return null;
      }
      return heard.value;
    },
  );
}

it.effect("a person makes a Section and changes it, and it is theirs alone", () =>
  Effect.gen(function* ownSections() {
    const cookout = yield* TestCookout;
    const [ada, bob] = yield* Effect.all(
      [cookout.createIdentity("ada", HUMAN), cookout.createIdentity("bob", HUMAN)],
      ONE_AT_A_TIME,
    );
    yield* madeBy(ada.client, "Work");
    const made = yield* answer(() => ada.client.createSection({ name: "  Play " }));
    const play = idNamed(made, "Play");
    const changed = yield* answer(() => ada.client.changeSection(play, { collapsed: true, name: "Fun", position: 0 }));
    const listed = yield* Effect.all([answer(ada.client.listSections), answer(bob.client.listSections)], ONE_AT_A_TIME);

    expect(made).toMatchObject({ sections: [{ name: "Work" }, { channels: [], collapsed: false, name: "Play" }] });
    expect(changed).toMatchObject({ sections: [{ collapsed: true, id: play, name: "Fun" }, { name: "Work" }] });
    expect(listed).toStrictEqual([changed, { sections: [] }]);
  }).pipe(Effect.provide(testCookout())),
);

it.effect("deleting a Section leaves its channels in none", () =>
  Effect.gen(function* deleting() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const play = yield* madeBy(cookout.client, "Play");
    const work = yield* madeBy(cookout.client, "Work");
    yield* answer(() => cookout.client.placeChannel("grill", play));
    const deleted = yield* answer(() => cookout.client.deleteSection(play));

    expect(deleted).toStrictEqual({ sections: [{ channels: [], collapsed: false, id: work, name: "Work" }] });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a person moves a channel into a Section and back out, and a channel that isn't there is 404", () =>
  Effect.gen(function* placing() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const work = yield* madeBy(cookout.client, "Work");
    const placed = yield* answer(() => cookout.client.placeChannel("grill", work));
    const out = yield* answer(() => cookout.client.placeChannel("grill", null));
    const refused = yield* Effect.forEach(
      ["nowhere", "No!"],
      (channel) => refusal(() => cookout.client.placeChannel(channel, work)),
      ONE_AT_A_TIME,
    );

    expect(placed).toMatchObject({ sections: [{ channels: ["grill"], name: "Work" }] });
    expect(out).toMatchObject({ sections: [{ channels: [], name: "Work" }] });
    expect(refused).toMatchObject(Arr.makeBy(refused.length, () => ({ code: "channel_not_found", status: NOT_FOUND })));
  }).pipe(Effect.provide(testCookout())),
);

it.effect("another person's Section, or something that is no ID, is 404 section_not_found", () =>
  Effect.gen(function* missing() {
    const cookout = yield* TestCookout;
    const bob = yield* cookout.createIdentity("bob", HUMAN);
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const work = yield* madeBy(cookout.client, "Work");
    const headers = { authorization: `Bearer ${bob.token}` };
    const refused = yield* Effect.all(
      [
        refusal(() => bob.client.changeSection(work, { name: "Mine" })),
        refusal(() => bob.client.deleteSection(work)),
        refusal(() => bob.client.placeChannel("grill", work)),
      ],
      ONE_AT_A_TIME,
    );
    const noId = yield* answer(() =>
      request({ baseUrl: cookout.url, headers, method: "DELETE", path: "/v1/sections/work" }),
    );

    expect(refused).toMatchObject(Arr.makeBy(refused.length, () => ({ code: "section_not_found", status: NOT_FOUND })));
    expect(noId).toMatchObject({ json: { error: { code: "section_not_found" } }, status: NOT_FOUND });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a Section's name is 1 to 80 characters once trimmed", () =>
  Effect.gen(function* names() {
    const cookout = yield* TestCookout;
    const refused = yield* Effect.forEach(
      ["   ", Str.repeat(TOO_LONG)("x")],
      (name) => refusal(() => cookout.client.createSection({ name })),
      ONE_AT_A_TIME,
    );

    expect(refused).toMatchObject(Arr.makeBy(refused.length, () => ({ code: "invalid_request", status: BAD_REQUEST })));
  }).pipe(Effect.provide(testCookout())),
);

it.effect("an agent has no Sections: its calls are 403 human_only", () =>
  Effect.gen(function* agentRefused() {
    const cookout = yield* TestCookout;
    const agent = yield* cookout.createIdentity("helper");
    const refused = yield* Effect.all(
      [refusal(agent.client.listSections), refusal(() => agent.client.createSection({ name: "Work" }))],
      ONE_AT_A_TIME,
    );

    expect(refused).toMatchObject(Arr.makeBy(refused.length, () => ({ code: "human_only", status: FORBIDDEN })));
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a person's streams hear their own Sections change, and nobody else's", () =>
  Effect.gen(function* heardLive() {
    const cookout = yield* TestCookout;
    const ada = yield* cookout.createIdentity("ada", HUMAN);
    const bob = yield* cookout.createIdentity("bob", HUMAN);
    const events = yield* watching(ada.client);
    yield* madeBy(bob.client, "Bob's");
    const made = yield* answer(() => ada.client.createSection({ name: "Work" }));
    const heard = yield* nextSections(events);

    expect(heard).toStrictEqual({ ...made, type: "sections" });
  }).pipe(Effect.provide(testCookout())),
);

it.effect("a deleted channel is back in its Section once restored, and its person's streams hear so", () =>
  Effect.gen(function* heardRestored() {
    const cookout = yield* TestCookout;
    yield* answer(() => cookout.client.createChannel({ name: "grill" }));
    const placed = yield* Effect.flatMap(madeBy(cookout.client, "Work"), (work) =>
      answer(() => cookout.client.placeChannel("grill", work)),
    );
    yield* answer(() => cookout.client.deleteChannel("grill"));
    const without = yield* answer(cookout.client.listSections);
    const events = yield* watching(cookout.client);
    yield* answer(() => cookout.client.restoreChannel("grill"));
    const heard = yield* nextSections(events);

    expect(without).toMatchObject({ sections: [{ channels: [], name: "Work" }] });
    expect(heard).toStrictEqual({ ...placed, type: "sections" });
  }).pipe(Effect.provide(testCookout())),
);
