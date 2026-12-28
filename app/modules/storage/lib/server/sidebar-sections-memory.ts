import { Array as Arr, Effect, Option, Order, Predicate } from "effect";
import type { Channel, ChannelName, Section, SectionId } from "../../../channels/index.ts";
import type { SectionChange, SidebarSectionsSection } from "./sidebar-sections.ts";
import type { Fails } from "./errors.ts";
import type { IdentityName } from "../../../identities/index.ts";
import type { MemoryState } from "./memory-state.ts";
import { isSectionId } from "../../../channels/index.ts";
import { movedTo } from "./sidebar-sections.ts";

const ONE = 1;

interface MemorySectionsOptions {
  readonly state: MemoryState;
  readonly findChannel: (name: ChannelName) => Fails<Channel | undefined>;
}

interface MemorySidebarSections extends SidebarSectionsSection {
  readonly forgetSections: (person: IdentityName) => Effect.Effect<void>;
}

type Held = Omit<Section, "channels">;

interface PersonSections {
  readonly sections: readonly Held[];
  readonly placed: ReadonlyMap<ChannelName, SectionId>;
}

const NONE: PersonSections = { placed: new Map(), sections: [] };

function withChange(sections: readonly Held[], held: Held, change: Readonly<SectionChange>): readonly Held[] {
  const { collapsed = held.collapsed, name = held.name, position = sections.indexOf(held) } = change;
  const next = { collapsed, id: held.id, name };
  const changed = Arr.map(sections, (each) => {
    if (each === held) {
      return next;
    }
    return each;
  });
  return movedTo({ item: next, items: changed, position });
}

function placedIn(held: PersonSections, channel: ChannelName, section: SectionId | null): PersonSections {
  const placed = new Map(held.placed);
  placed.delete(channel);
  if (section !== null) {
    placed.set(channel, section);
  }
  return { ...held, placed };
}

function without(held: PersonSections, id: SectionId): PersonSections {
  const kept = Arr.filter([...held.placed], (entry: readonly [ChannelName, SectionId]) => !entry.includes(id));
  return { placed: new Map(kept), sections: Arr.filter(held.sections, (section) => section.id !== id) };
}

function nextIds(): () => Option.Option<SectionId> {
  let last = 0;
  return () => {
    last += ONE;
    return Option.liftPredicate(last, isSectionId);
  };
}

interface People {
  readonly held: (person: IdentityName) => PersonSections;
  readonly keep: (person: IdentityName, held: PersonSections) => Fails<readonly Section[]>;
  readonly shown: (person: IdentityName) => Fails<readonly Section[]>;
  readonly forget: (person: IdentityName) => void;
}

function peopleOf({ findChannel, state }: MemorySectionsOptions): People {
  const people = new Map<IdentityName, PersonSections>();
  function held(person: IdentityName): PersonSections {
    return people.get(person) ?? NONE;
  }
  function shown(person: IdentityName): Fails<readonly Section[]> {
    return Effect.gen(function* showSections() {
      yield* state.ensureOpen;
      const { placed, sections } = held(person);
      const live = yield* Effect.filter([...placed.keys()], (name) =>
        Effect.map(findChannel(name), Predicate.isNotUndefined),
      );
      const channels = Arr.sort(live, Order.String);
      return Arr.map(sections, ({ collapsed, id, name }) => ({
        channels: Arr.filter(channels, (channel) => placed.get(channel) === id),
        collapsed,
        id,
        name,
      }));
    });
  }
  return {
    forget: (person) => {
      people.delete(person);
    },
    held,
    keep: (person, next) =>
      Effect.andThen(
        Effect.sync(() => people.set(person, next)),
        shown(person),
      ),
    shown,
  };
}

function changing(
  people: People,
  person: IdentityName,
  change: (held: PersonSections) => Option.Option<PersonSections>,
): Fails<readonly Section[] | undefined> {
  return Effect.flatMap(people.shown(person), () =>
    Option.match(change(people.held(person)), {
      onNone: () => Effect.undefined,
      onSome: (next) => people.keep(person, next),
    }),
  );
}

function sectionIn({ sections }: PersonSections, id: SectionId): Option.Option<Held> {
  return Arr.findFirst(sections, (section) => section.id === id);
}

function memorySidebarSections(options: MemorySectionsOptions): MemorySidebarSections {
  const people = peopleOf(options);
  const nextId = nextIds();
  return {
    changeSection: (person, id, change) =>
      changing(people, person, (held) =>
        Option.map(sectionIn(held, id), (section) => ({
          ...held,
          sections: withChange(held.sections, section, change),
        })),
      ),
    createSection: (person, name) =>
      Effect.flatMap(people.shown(person), () => {
        const held = people.held(person);
        const made = Arr.map(Option.toArray(nextId()), (id) => ({ collapsed: false, id, name }));
        return people.keep(person, { ...held, sections: [...held.sections, ...made] });
      }),
    deleteSection: (person, id) =>
      changing(people, person, (held) => Option.map(sectionIn(held, id), () => without(held, id))),
    forgetSections: (person) =>
      Effect.sync(() => {
        people.forget(person);
      }),
    listSections: people.shown,
    placeChannel: (person, channel, section) =>
      Effect.gen(function* placeChannel() {
        const found = yield* options.findChannel(channel);
        if (Predicate.isUndefined(found)) {
          return "channel_not_found" as const;
        }
        const held = people.held(person);
        if (section !== null && Option.isNone(sectionIn(held, section))) {
          return "section_not_found" as const;
        }
        return yield* people.keep(person, placedIn(held, channel, section));
      }),
  };
}

export { memorySidebarSections };
