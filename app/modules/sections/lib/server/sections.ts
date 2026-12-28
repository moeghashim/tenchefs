import { Array as Arr, Context, Effect, Layer, Option, Predicate, PubSub } from "effect";
import {
  ChangeSectionRequestSchema,
  CreateSectionRequestSchema,
  PlaceChannelRequestSchema,
  SectionsResponseSchema,
} from "./wire.ts";
import type { ChannelName, Section, SectionId } from "../../../channels/index.ts";
import { HttpServerRequest, HttpServerResponse } from "effect/http";
import { channelSectionPath, isChannelName, isSectionId, sectionPath, sectionsPath } from "../../../channels/index.ts";
import { Caller } from "../../../identities/server.ts";
import type { Refusal } from "../../../http/index.ts";
import type { Route } from "../../../http/server.ts";
import type { Scope } from "effect";
import { Storage } from "../../../storage/server.ts";
import type { StorageUnavailable } from "../../../storage/server.ts";
import { channelNotFound } from "../../../channels/server.ts";
import { echoed } from "../../../http/index.ts";

const CREATED = 201;
const FORBIDDEN = 403;
const NOT_FOUND = 404;

type Person = Caller["Service"]["name"];

type Change = typeof ChangeSectionRequestSchema.Type;

type Answer = Effect.Effect<readonly Section[], Refusal | StorageUnavailable>;

interface ChangedSections {
  readonly person: Person;
  readonly sections: readonly Section[];
}

interface SectionsNeeds {
  readonly storage: Storage["Service"];
  readonly publish: (changed: ChangedSections) => Effect.Effect<boolean>;
}

interface SectionsService {
  readonly list: (person: Person) => Effect.Effect<readonly Section[], StorageUnavailable>;
  readonly create: (person: Person, name: string) => Answer;
  readonly change: (person: Person, id: SectionId, change: Change) => Answer;
  readonly remove: (person: Person, id: SectionId) => Answer;
  readonly place: (person: Person, channel: string, section: SectionId | null) => Answer;
  readonly changed: Effect.Effect<PubSub.Subscription<ChangedSections>, never, Scope.Scope>;
}

const humanOnly: Refusal = {
  code: "human_only",
  message: "Only a human identity has Sections in its sidebar.",
  status: FORBIDDEN,
};

function missingSection(asked: string): Refusal {
  return { code: "section_not_found", message: `You have no Section with the ID ${echoed(asked)}.`, status: NOT_FOUND };
}

function sectionsHolding(channel: ChannelName): (sections: readonly Section[]) => readonly Section[] {
  return (sections) => {
    if (Arr.some(sections, (section) => section.channels.includes(channel))) {
      return sections;
    }
    return [];
  };
}

type FoundOrNot = readonly Section[] | undefined;

function found(id: SectionId): (outcome: Effect.Effect<FoundOrNot, StorageUnavailable>) => Answer {
  return (outcome) => Effect.filterOrFail(outcome, Predicate.isNotUndefined, () => missingSection(String(id)));
}

function placed({ storage }: SectionsNeeds): SectionsService["place"] {
  return (person, channel, section) =>
    Effect.gen(function* placeChannel() {
      if (!isChannelName(channel)) {
        return yield* Effect.fail(channelNotFound(channel));
      }
      const outcome = yield* storage.placeChannel(person, channel, section);
      if (outcome === "channel_not_found") {
        return yield* Effect.fail(channelNotFound(channel));
      }
      if (outcome === "section_not_found") {
        return yield* Effect.fail(missingSection(String(section)));
      }
      return outcome;
    });
}

function sectionsOn(needs: SectionsNeeds): Omit<SectionsService, "changed"> {
  const { publish, storage } = needs;
  const place = placed(needs);
  function published(person: Person, answer: Effect.Effect<readonly Section[], Refusal | StorageUnavailable>): Answer {
    return Effect.tap(answer, (sections) => publish({ person, sections }));
  }
  return {
    change: (person, id, change) => published(person, storage.changeSection(person, id, change).pipe(found(id))),
    create: (person, name) => published(person, storage.createSection(person, name)),
    list: storage.listSections,
    place: (person, channel, section) => published(person, place(person, channel, section)),
    remove: (person, id) => published(person, storage.deleteSection(person, id).pipe(found(id))),
  };
}

class Sections extends Context.Service<Sections, SectionsService>()("@ai-hero/cookout/sections/lib/server/sections") {}

const sectionsLayer: Layer.Layer<Sections, never, Storage> = Layer.effect(
  Sections,
  Effect.gen(function* sectionsOnStorage() {
    const storage = yield* Storage;
    const hub = yield* PubSub.unbounded<ChangedSections>();
    return {
      ...sectionsOn({ publish: (changed) => PubSub.publish(hub, changed), storage }),
      changed: PubSub.subscribe(hub),
    };
  }),
);

const callingPerson: Effect.Effect<Person, Refusal, Caller> = Effect.flatMap(Caller, ({ kind, name }) => {
  if (kind === "human") {
    return Effect.succeed(name);
  }
  return Effect.fail(humanOnly);
});

type Params = Readonly<Record<string, string | undefined>>;

function askedId(params: Params): Effect.Effect<SectionId, Refusal> {
  const asked = String(params["id"]);
  const id = Option.liftPredicate(Number(asked), isSectionId);
  return Effect.mapError(Effect.fromOption(id), () => missingSection(asked));
}

const sectionRoutes: readonly Route<Caller | Sections>[] = [
  {
    handle: () =>
      Effect.gen(function* listSectionsRoute() {
        const person = yield* callingPerson;
        const service = yield* Sections;
        const sections = yield* service.list(person);
        return yield* HttpServerResponse.schemaJson(SectionsResponseSchema)({ sections });
      }),
    method: "GET",
    path: sectionsPath,
  },
  {
    handle: () =>
      Effect.gen(function* createSectionRoute() {
        const person = yield* callingPerson;
        const { name } = yield* HttpServerRequest.schemaBodyJson(CreateSectionRequestSchema, { errors: "all" });
        const service = yield* Sections;
        const sections = yield* service.create(person, name);
        return yield* HttpServerResponse.schemaJson(SectionsResponseSchema)({ sections }, { status: CREATED });
      }),
    method: "POST",
    path: sectionsPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* changeSectionRoute() {
        const person = yield* callingPerson;
        const id = yield* askedId(params);
        const change = yield* HttpServerRequest.schemaBodyJson(ChangeSectionRequestSchema, { errors: "all" });
        const service = yield* Sections;
        const sections = yield* service.change(person, id, change);
        return yield* HttpServerResponse.schemaJson(SectionsResponseSchema)({ sections });
      }),
    method: "PATCH",
    path: sectionPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* deleteSectionRoute() {
        const person = yield* callingPerson;
        const id = yield* askedId(params);
        const service = yield* Sections;
        const sections = yield* service.remove(person, id);
        return yield* HttpServerResponse.schemaJson(SectionsResponseSchema)({ sections });
      }),
    method: "DELETE",
    path: sectionPath,
  },
  {
    handle: (params) =>
      Effect.gen(function* placeChannelRoute() {
        const person = yield* callingPerson;
        const { section } = yield* HttpServerRequest.schemaBodyJson(PlaceChannelRequestSchema, { errors: "all" });
        const service = yield* Sections;
        const sections = yield* service.place(person, String(params["name"]), section);
        return yield* HttpServerResponse.schemaJson(SectionsResponseSchema)({ sections });
      }),
    method: "PUT",
    path: channelSectionPath,
  },
];

export { Sections, sectionRoutes, sectionsHolding, sectionsLayer };
